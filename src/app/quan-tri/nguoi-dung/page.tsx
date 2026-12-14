"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { UserRole } from "@/types/cham-cong";
import {
  Users,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  RefreshCw,
  Building2,
  Mail,
  ChevronRight,
  ArrowLeft,
  KeyRound,
  FileSpreadsheet,
  Check,
  Lock,
  Unlock,
  Pencil,
} from "lucide-react";

interface AdminUser {
  id: string;
  name: string;
  full_name: string;
  username?: string | null;
  employee_code?: string | null;
  email: string;
  role: UserRole;
  department: string;
  position?: string;
  status: string;
  created_at: string;
  source?: string;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  message: string;
}

const ROLE_OPTIONS: { role: UserRole; label: string; desc: string; color: string; badgeBg: string; textCol: string; borderCol: string }[] = [
  {
    role: "SUPER_ADMIN",
    label: "SUPER_ADMIN",
    desc: "Toàn quyền quản trị hệ thống, cấp quyền tài khoản khác",
    color: "purple",
    badgeBg: "bg-purple-100 dark:bg-purple-950/70",
    textCol: "text-purple-700 dark:text-purple-300",
    borderCol: "border-purple-300 dark:border-purple-800",
  },
  {
    role: "ACCOUNTANT",
    label: "ACCOUNTANT",
    desc: "Kế toán: chấm công, tính lương, duyệt ứng lương",
    color: "blue",
    badgeBg: "bg-blue-100 dark:bg-blue-950/70",
    textCol: "text-blue-700 dark:text-blue-300",
    borderCol: "border-blue-300 dark:border-blue-800",
  },
  {
    role: "DEPARTMENT_HEAD",
    label: "DEPARTMENT_HEAD",
    desc: "Trưởng phòng: duyệt công và thành viên nội bộ",
    color: "amber",
    badgeBg: "bg-amber-100 dark:bg-amber-950/70",
    textCol: "text-amber-700 dark:text-amber-300",
    borderCol: "border-amber-300 dark:border-amber-800",
  },
  {
    role: "EMPLOYEE",
    label: "EMPLOYEE",
    desc: "Nhân viên thông thường: chấm công, xem lương",
    color: "emerald",
    badgeBg: "bg-emerald-100 dark:bg-emerald-950/70",
    textCol: "text-emerald-700 dark:text-emerald-300",
    borderCol: "border-emerald-300 dark:border-emerald-800",
  },
];

const DEPARTMENT_LIST = [
  "Phòng Kỹ Thuật",
  "Phòng Kinh Doanh",
  "Phòng Kế Toán - Tài Chính",
  "Phòng Hành Chính - Nhân Sự",
  "Ban Giám Đốc",
];

export default function AdminUsersPage() {
  const { user, isSuperAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  // Dữ liệu danh sách tài khoản
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bộ lọc & Tìm kiếm
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [deptFilter, setDeptFilter] = useState<string>("ALL");

  // State cập nhật role cho từng dòng (loading spinner theo ID)
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [actionUserId, setActionUserId] = useState<string | null>(null);

  // Modal chỉnh sửa thông tin tài khoản
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editDept, setEditDept] = useState("Phòng Kỹ Thuật");
  const [editPosition, setEditPosition] = useState("Nhân viên");
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Modal đặt lại mật khẩu
  const [resetPwdUser, setResetPwdUser] = useState<AdminUser | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState("123456");
  const [resetPwdSubmitting, setResetPwdSubmitting] = useState(false);

  // Modal tạo tài khoản mới
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [formUsername, setFormUsername] = useState("");
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("123456");
  const [formRole, setFormRole] = useState<UserRole>("EMPLOYEE");
  const [formDepartment, setFormDepartment] = useState("Phòng Kỹ Thuật");
  const [formPosition, setFormPosition] = useState("Nhân viên");
  const [formPhone, setFormPhone] = useState("");

  // Toast Notification
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [departmentList, setDepartmentList] = useState<string[]>(DEPARTMENT_LIST);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await fetch("/api/phong-ban");
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.departments)) {
        const names = data.departments.map((d: { name: string }) => d.name);
        const merged = Array.from(new Set([...names, "Ban Giám Đốc", ...DEPARTMENT_LIST]));
        setDepartmentList(merged);
      }
    } catch {}
  }, []);

  const addToast = useCallback((type: "success" | "error" | "info", title: string, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. BẢO VỆ TRUY CẬP: Chỉ cho phép SUPER_ADMIN, role khác chuyển về trang chủ "/"
  useEffect(() => {
    if (!authLoading) {
      if (!user || !isSuperAdmin) {
        router.replace("/");
      }
    }
  }, [user, isSuperAdmin, authLoading, router]);

  // 2. Tải danh sách tài khoản từ API GET /api/admin/users
  const fetchUsers = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);

      const res = await fetch("/api/quan-tri/nguoi-dung");
      if (res.status === 401 || res.status === 403) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers(data.users || []);
      } else {
        addToast("error", "Lỗi tải dữ liệu", data.message || "Không thể tải danh sách tài khoản");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể kết nối đến máy chủ quản trị");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, addToast]);

  useEffect(() => {
    if (!authLoading && isSuperAdmin) {
      fetchUsers();
      fetchDepartments();
    }
  }, [authLoading, isSuperAdmin, fetchUsers, fetchDepartments]);

  // 3. Thay đổi quyền tức thời qua API PATCH /api/admin/users/:id/role
  const handleRoleChange = async (userId: string, newRole: UserRole, currentUserName: string, currentRole: UserRole) => {
    if (newRole === currentRole) return;

    // Chặn nếu người dùng cố hạ quyền tài khoản gốc admin
    const targetUser = users.find((u) => u.id === userId);
    if (
      (userId === "admin-system" ||
        userId === "86046d6b-8d36-4a28-a223-6175b9113bf9" ||
        targetUser?.username === "admin" ||
        targetUser?.employee_code === "ADMIN01") &&
      newRole !== "SUPER_ADMIN"
    ) {
      addToast("error", "Hành động bị chặn", "Không thể hạ quyền tài khoản Quản trị viên hệ thống gốc!");
      return;
    }

    try {
      setUpdatingRoleId(userId);

      // Cập nhật optimistic UI trước
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
      );

      const res = await fetch(`/api/quan-tri/nguoi-dung/${userId}/vai-tro`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ role: newRole }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        addToast(
          "success",
          "Cập nhật quyền thành công",
          `Đã chuyển vai trò của "${currentUserName}" sang ${newRole}`
        );
      } else {
        // Hoàn tác lại nếu lỗi
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, role: currentRole } : u))
        );
        addToast("error", "Cập nhật thất bại", data.message || "Có lỗi xảy ra khi đổi quyền.");
      }
    } catch {
      // Hoàn tác lại nếu lỗi kết nối
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: currentRole } : u))
      );
      addToast("error", "Lỗi mạng", "Không thể kết nối tới máy chủ để cập nhật quyền.");
    } finally {
      setUpdatingRoleId(null);
    }
  };

  // 3b. Khóa / Mở khóa tài khoản
  const handleToggleLockUser = async (targetUser: AdminUser) => {
    const isRoot =
      targetUser.id === "admin-system" ||
      targetUser.id === "86046d6b-8d36-4a28-a223-6175b9113bf9" ||
      targetUser.username === "admin" ||
      targetUser.employee_code === "ADMIN01";
    if (isRoot) {
      addToast("error", "Hành động bị chặn", "Không thể khóa tài khoản Quản trị viên hệ thống gốc!");
      return;
    }
    const nextStatus = targetUser.status === "locked" ? "active" : "locked";
    try {
      setActionUserId(targetUser.id);
      const res = await fetch(`/api/quan-tri/nguoi-dung/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, status: nextStatus } : u)));
        addToast(
          "success",
          nextStatus === "locked" ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản",
          `${targetUser.name || targetUser.full_name} hiện đang ở trạng thái ${nextStatus === "locked" ? "Đã khóa" : "Hoạt động"}.`
        );
      } else {
        addToast("error", "Thất bại", data.message || "Không thể cập nhật trạng thái tài khoản.");
      }
    } catch {
      addToast("error", "Lỗi mạng", "Không thể kết nối máy chủ.");
    } finally {
      setActionUserId(null);
    }
  };

  // 3c. Lưu sửa thông tin tài khoản
  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editFullName.trim()) {
      addToast("error", "Thiếu thông tin", "Họ tên không được để trống.");
      return;
    }
    try {
      setEditSubmitting(true);
      const res = await fetch(`/api/quan-tri/nguoi-dung/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editFullName.trim(),
          department: editDept,
          position: editPosition.trim() || "Nhân viên",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === editingUser.id
              ? {
                  ...u,
                  name: editFullName.trim(),
                  full_name: editFullName.trim(),
                  department: editDept,
                  position: editPosition.trim() || "Nhân viên",
                }
              : u
          )
        );
        addToast("success", "Cập nhật thành công", `Đã cập nhật hồ sơ tài khoản ${editFullName.trim()}.`);
        setEditingUser(null);
      } else {
        addToast("error", "Cập nhật thất bại", data.message || "Không thể lưu thay đổi.");
      }
    } catch {
      addToast("error", "Lỗi mạng", "Không thể kết nối máy chủ.");
    } finally {
      setEditSubmitting(false);
    }
  };

  // 3d. Đặt lại mật khẩu tài khoản
  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwdUser || newPasswordInput.trim().length < 6) {
      addToast("error", "Mật khẩu yếu", "Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }
    try {
      setResetPwdSubmitting(true);
      const res = await fetch(`/api/quan-tri/nguoi-dung/${resetPwdUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPasswordInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        addToast(
          "success",
          "Đặt lại mật khẩu thành công",
          `Đã cập nhật mật khẩu mới cho @${resetPwdUser.username || resetPwdUser.name}.`
        );
        setResetPwdUser(null);
      } else {
        addToast("error", "Thất bại", data.message || "Không thể đặt lại mật khẩu.");
      }
    } catch {
      addToast("error", "Lỗi mạng", "Không thể kết nối máy chủ.");
    } finally {
      setResetPwdSubmitting(false);
    }
  };

  // 4. Mở modal tạo mới tài khoản
  const handleOpenCreateModal = () => {
    setFormUsername("");
    setFormFullName("");
    setFormEmail("");
    setFormPassword("123456");
    setFormRole("EMPLOYEE");
    setFormDepartment("Phòng Kỹ Thuật");
    setFormPosition("Nhân viên");
    setFormPhone("");
    setIsCreateModalOpen(true);
  };

  // 5. Submit form tạo tài khoản qua POST /api/admin/users
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFullName.trim()) {
      addToast("error", "Thiếu thông tin", "Vui lòng nhập họ và tên nhân viên.");
      return;
    }
    if (!formUsername.trim()) {
      addToast("error", "Thiếu thông tin", "Vui lòng nhập tên đăng nhập.");
      return;
    }

    try {
      setCreateSubmitting(true);
      const payload = {
        username: formUsername.trim().toLowerCase(),
        full_name: formFullName.trim(),
        email: formEmail.trim() || `${formUsername.trim().toLowerCase()}@company.local`,
        password: formPassword || "123456",
        role: formRole,
        department: formDepartment,
        position: formPosition.trim() || "Nhân viên",
        phone: formPhone.trim(),
      };

      const res = await fetch("/api/quan-tri/nguoi-dung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        addToast(
          "success",
          "Tạo tài khoản thành công",
          `Đã tạo tài khoản "${payload.full_name}" với quyền ${payload.role}`
        );
        setIsCreateModalOpen(false);
        fetchUsers(true);
      } else {
        addToast("error", "Không thể tạo tài khoản", data.message || "Lỗi tạo tài khoản mới.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi yêu cầu tạo tài khoản.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  // 6. Tính toán thống kê theo từng Role
  const stats = useMemo(() => {
    const total = users.length;
    const superAdminCount = users.filter((u) => u.role === "SUPER_ADMIN").length;
    const accountantCount = users.filter((u) => u.role === "ACCOUNTANT").length;
    const deptHeadCount = users.filter((u) => u.role === "DEPARTMENT_HEAD").length;
    const employeeCount = users.filter((u) => u.role === "EMPLOYEE").length;
    return { total, superAdminCount, accountantCount, deptHeadCount, employeeCount };
  }, [users]);

  // 7. Lọc danh sách theo tìm kiếm, role, department
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchSearch =
        !searchQuery.trim() ||
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.username && u.username.toLowerCase().includes(searchQuery.toLowerCase())) ||
        u.department.toLowerCase().includes(searchQuery.toLowerCase());

      const matchRole = roleFilter === "ALL" || u.role === roleFilter;
      const matchDept = deptFilter === "ALL" || u.department === deptFilter;

      return matchSearch && matchRole && matchDept;
    });
  }, [users, searchQuery, roleFilter, deptFilter]);

  // Màn hình loading chờ thẩm định quyền
  if (authLoading || (!isSuperAdmin && loading)) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3.5 bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl max-w-sm w-full text-center animate-pulse">
          <Loader2 className="w-10 h-10 text-purple-600 animate-spin" />
          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
            Đang xác thực quyền Super Admin...
          </h3>
          <p className="text-xs text-slate-500">
            Hệ thống đang kiểm tra chữ ký định danh và quyền hạn quản trị hệ thống.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 py-6 px-2 sm:px-4 lg:px-6 w-full mx-auto space-y-6">
      {/* ==================================================================== */}
      {/* TOAST NOTIFICATION CONTAINER */}
      {/* ==================================================================== */}
      <div className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl shadow-xl border backdrop-blur-md animate-in slide-in-from-top-4 duration-200 transition-all ${
              toast.type === "success"
                ? "bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                : toast.type === "error"
                ? "bg-red-50/95 dark:bg-red-950/90 border-red-300 dark:border-red-800 text-red-900 dark:text-red-100"
                : "bg-blue-50/95 dark:bg-blue-950/90 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-100"
            }`}
          >
            {toast.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />}
            {toast.type === "error" && <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />}
            {toast.type === "info" && <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />}

            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-tight">{toast.title}</p>
              <p className="text-xs opacity-90 mt-0.5 leading-snug">{toast.message}</p>
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>

      {/* ==================================================================== */}
      {/* HEADER SECTION & BREADCRUMB */}
      {/* ==================================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Link href="/cham-cong" className="hover:text-purple-600 transition-colors flex items-center gap-1">
              <ArrowLeft size={13} />
              <span>Chấm công</span>
            </Link>
            <ChevronRight size={12} className="text-slate-400" />
            <span className="text-purple-600 dark:text-purple-400">Quản trị Hệ thống</span>
            <ChevronRight size={12} className="text-slate-400" />
            <span className="text-slate-700 dark:text-slate-300 font-bold">Quản lý Tài khoản (RBAC)</span>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-500/20">
                <ShieldCheck size={20} />
              </div>
              <span>Quản lý Tài khoản & Phân quyền</span>
            </h1>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              <KeyRound size={12} />
              <span>SUPER_ADMIN ONLY</span>
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Kiểm soát quyền truy cập hệ thống theo mô hình RBAC 4 cấp bậc: SUPER_ADMIN, ACCOUNTANT, DEPARTMENT_HEAD, EMPLOYEE.
          </p>
        </div>

        {/* Nút hành động chính */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => fetchUsers(true)}
            disabled={refreshing}
            title="Làm mới dữ liệu"
            className="p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all font-semibold text-xs flex items-center gap-1.5"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin text-purple-600" : ""} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <Link
            href="/quan-ly-nhan-su"
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-2xl text-xs font-bold border border-blue-200 dark:border-blue-800 transition-all"
            title="Mở giao diện Hệ thống Quản trị Nhân sự"
          >
            <Building2 size={15} />
            <span>Quản trị Nhân sự</span>
          </Link>

          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-2xl text-xs sm:text-sm font-bold shadow-md shadow-purple-500/20 transition-all active:scale-95"
          >
            <UserPlus size={16} />
            <span>+ Thêm tài khoản mới</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* STATS CARDS THEO ROLE */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <button
          onClick={() => setRoleFilter("ALL")}
          className={`p-4 rounded-3xl border text-left transition-all ${
            roleFilter === "ALL"
              ? "bg-purple-50/80 dark:bg-purple-950/40 border-purple-400 dark:border-purple-700 ring-2 ring-purple-500/20 shadow-sm"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tất cả tài khoản</span>
            <Users size={16} className="text-slate-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{stats.total}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Nhấp để xem toàn bộ</p>
        </button>

        <button
          onClick={() => setRoleFilter("SUPER_ADMIN")}
          className={`p-4 rounded-3xl border text-left transition-all ${
            roleFilter === "SUPER_ADMIN"
              ? "bg-purple-50 dark:bg-purple-950/50 border-purple-500 ring-2 ring-purple-500/20 shadow-sm"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-purple-300"
          }`}
        >
          <div className="flex items-center justify-between text-purple-600 dark:text-purple-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Super Admin</span>
            <Shield size={16} />
          </div>
          <p className="text-2xl font-black text-purple-700 dark:text-purple-300">{stats.superAdminCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Toàn quyền hệ thống</p>
        </button>

        <button
          onClick={() => setRoleFilter("ACCOUNTANT")}
          className={`p-4 rounded-3xl border text-left transition-all ${
            roleFilter === "ACCOUNTANT"
              ? "bg-blue-50 dark:bg-blue-950/50 border-blue-500 ring-2 ring-blue-500/20 shadow-sm"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-blue-300"
          }`}
        >
          <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Kế toán</span>
            <FileSpreadsheet size={16} />
          </div>
          <p className="text-2xl font-black text-blue-700 dark:text-blue-300">{stats.accountantCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Lương & Chấm công</p>
        </button>

        <button
          onClick={() => setRoleFilter("DEPARTMENT_HEAD")}
          className={`p-4 rounded-3xl border text-left transition-all ${
            roleFilter === "DEPARTMENT_HEAD"
              ? "bg-amber-50 dark:bg-amber-950/50 border-amber-500 ring-2 ring-amber-500/20 shadow-sm"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-amber-300"
          }`}
        >
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Trưởng phòng</span>
            <Building2 size={16} />
          </div>
          <p className="text-2xl font-black text-amber-700 dark:text-amber-300">{stats.deptHeadCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Duyệt công nội bộ</p>
        </button>

        <button
          onClick={() => setRoleFilter("EMPLOYEE")}
          className={`p-4 rounded-3xl border text-left transition-all col-span-2 sm:col-span-1 ${
            roleFilter === "EMPLOYEE"
              ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-300"
          }`}
        >
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Nhân viên</span>
            <Users size={16} />
          </div>
          <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300">{stats.employeeCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Quyền cơ bản</p>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* FILTER & SEARCH BAR */}
      {/* ==================================================================== */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row gap-3.5 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3.5 top-3 text-slate-400" size={17} />
          <input
            type="text"
            placeholder="Tìm theo họ tên, email, username, phòng ban..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter size={14} />
            <span>Vai trò:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">Tất cả vai trò ({stats.total})</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN ({stats.superAdminCount})</option>
              <option value="ACCOUNTANT">ACCOUNTANT ({stats.accountantCount})</option>
              <option value="DEPARTMENT_HEAD">DEPARTMENT_HEAD ({stats.deptHeadCount})</option>
              <option value="EMPLOYEE">EMPLOYEE ({stats.employeeCount})</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Phòng ban:</span>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">Tất cả phòng ban</option>
              {departmentList.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* BẢNG DANH SÁCH TÀI KHOẢN VÀ DROPDOWN ĐỔI ROLE TỨC THÌ */}
      {/* ==================================================================== */}
      <div className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="w-full overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[940px] text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-4 px-4 sm:px-6">Nhân viên / Họ tên</th>
                <th className="py-4 px-4">Email & Liên hệ</th>
                <th className="py-4 px-4">Phòng ban</th>
                <th className="py-4 px-4 min-w-[220px]">
                  <div className="flex items-center gap-1.5">
                    <Shield size={13} className="text-purple-600 dark:text-purple-400" />
                    <span>Role hiện tại (Đổi tức thì)</span>
                  </div>
                </th>
                <th className="py-4 px-4">Trạng thái</th>
                <th className="py-4 px-4 text-right whitespace-nowrap">Hành động</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2.5">
                      <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
                      <p className="text-xs font-semibold">Đang tải danh sách tài khoản hệ thống...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <p className="text-sm font-semibold">Không tìm thấy tài khoản nào phù hợp bộ lọc.</p>
                    <p className="text-xs text-slate-400 mt-1">Hãy thử xóa bộ lọc tìm kiếm hoặc thêm tài khoản mới.</p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isUpdating = updatingRoleId === u.id;
                  const isActionBusy = actionUserId === u.id;
                  const isRootAdmin =
                    u.username === "admin" ||
                    u.id === "admin-system" ||
                    u.id === "86046d6b-8d36-4a28-a223-6175b9113bf9" ||
                    u.employee_code === "ADMIN01";
                  const initials = (u.username || u.name || "NV").slice(0, 2).toUpperCase();

                  const avatarBg =
                    u.role === "SUPER_ADMIN"
                      ? "bg-purple-600"
                      : u.role === "ACCOUNTANT"
                      ? "bg-blue-600"
                      : u.role === "DEPARTMENT_HEAD"
                      ? "bg-amber-600"
                      : "bg-emerald-600";

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Cột 1: Nhân viên / Họ tên */}
                      <td className="py-4 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-white text-xs shrink-0 shadow-xs ${avatarBg}`}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-900 dark:text-white leading-tight truncate">
                                {u.name || u.full_name}
                              </p>
                              {isRootAdmin && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                                  Root
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">
                              @{u.username || "chua_co_username"} • {u.position || "Nhân viên"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Cột 2: Email & Liên hệ */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
                          <Mail size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate max-w-[200px]">{u.email || "Chưa cập nhật"}</span>
                        </div>
                      </td>

                      {/* Cột 3: Phòng ban */}
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60">
                          <Building2 size={12} className="text-slate-400" />
                          <span>{u.department || "Chưa phân bổ"}</span>
                        </span>
                      </td>

                      {/* Cột 4: Role hiện tại - Dropdown chọn 4 quyền tự động gọi PATCH */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <div className="relative w-full max-w-[220px]">
                            <select
                              value={u.role}
                              disabled={isUpdating || isRootAdmin}
                              onChange={(e) =>
                                handleRoleChange(
                                  u.id,
                                  e.target.value as UserRole,
                                  u.name || u.full_name,
                                  u.role
                                )
                              }
                              className={`w-full py-1.5 pl-3 pr-8 rounded-xl text-xs font-black uppercase transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed border appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-xs ${
                                u.role === "SUPER_ADMIN"
                                  ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-800"
                                  : u.role === "ACCOUNTANT"
                                  ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800"
                                  : u.role === "DEPARTMENT_HEAD"
                                  ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800"
                                  : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                              }`}
                            >
                              <option value="SUPER_ADMIN" className="bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 font-bold">
                                SUPER_ADMIN (Tổng quản trị)
                              </option>
                              <option value="ACCOUNTANT" className="bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-bold">
                                ACCOUNTANT (Kế toán)
                              </option>
                              <option value="DEPARTMENT_HEAD" className="bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 font-bold">
                                DEPARTMENT_HEAD (Trưởng phòng)
                              </option>
                              <option value="EMPLOYEE" className="bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 font-bold">
                                EMPLOYEE (Nhân viên)
                              </option>
                            </select>

                            {/* Icon trạng thái loading hoặc mũi tên */}
                            <div className="absolute right-2.5 top-2 pointer-events-none">
                              {isUpdating ? (
                                <Loader2 size={13} className="text-purple-600 animate-spin" />
                              ) : (
                                <Shield size={12} className="opacity-40" />
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Cột 5: Trạng thái */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase whitespace-nowrap shrink-0 ${
                            u.status === "locked"
                              ? "bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
                              : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.status === "locked" ? "bg-red-600" : "bg-emerald-600"
                            }`}
                          />
                          <span>{u.status === "locked" ? "Đã khóa" : "Hoạt động"}</span>
                        </span>
                      </td>

                      {/* Cột 6: Hành động quản trị (Sửa / Đổi MK / Khóa-Mở khóa) */}
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setEditFullName(u.name || u.full_name || "");
                              setEditDept(u.department || "Phòng Kỹ Thuật");
                              setEditPosition(u.position || "Nhân viên");
                            }}
                            title="Sửa thông tin tài khoản"
                            aria-label={`Sửa tài khoản ${u.name || u.full_name}`}
                            className="p-2 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetPwdUser(u);
                              setNewPasswordInput("123456");
                            }}
                            title="Đặt lại mật khẩu"
                            aria-label={`Đặt lại mật khẩu cho ${u.name || u.full_name}`}
                            className="p-2 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors cursor-pointer"
                          >
                            <KeyRound size={14} />
                          </button>
                          {!isRootAdmin && (
                            <button
                              type="button"
                              disabled={isActionBusy}
                              onClick={() => handleToggleLockUser(u)}
                              title={u.status === "locked" ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                              aria-label={u.status === "locked" ? `Mở khóa ${u.name || u.full_name}` : `Khóa ${u.name || u.full_name}`}
                              className={`p-2 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                                u.status === "locked"
                                  ? "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                                  : "text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                              }`}
                            >
                              {isActionBusy ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : u.status === "locked" ? (
                                <Unlock size={14} />
                              ) : (
                                <Lock size={14} />
                              )}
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

      {/* ==================================================================== */}
      {/* MODAL THÊM TÀI KHOẢN MỚI */}
      {/* ==================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
              <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                  <UserPlus size={16} />
                </div>
                <span>Thêm tài khoản người dùng mới</span>
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateUser} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tên đăng nhập (Username) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="vd: ketoan_nguyen"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu khởi tạo *
                  </label>
                  <input
                    type="password"
                    required
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder="Mặc định 123456"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên nhân viên *
                  </label>
                  <input
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="vd: Nguyễn Thị Mai"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Địa chỉ Email
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="vd: mai.nguyen@company.local"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Phòng ban *
                  </label>
                  <select
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  >
                    {departmentList.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Chức danh / Vị trí
                  </label>
                  <input
                    type="text"
                    value={formPosition}
                    onChange={(e) => setFormPosition(e.target.value)}
                    placeholder="vd: Chuyên viên Kế toán"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* CHỌN QUYỀN BAN ĐẦU (ROLE) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Phân quyền vai trò ban đầu (RBAC Role) *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {ROLE_OPTIONS.map((opt) => {
                    const isSelected = formRole === opt.role;
                    return (
                      <label
                        key={opt.role}
                        className={`flex flex-col p-3 rounded-2xl border cursor-pointer transition-all ${
                          isSelected
                            ? `${opt.badgeBg} ${opt.borderCol} ring-2 ring-purple-500/30`
                            : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-xs font-black ${isSelected ? opt.textCol : "text-slate-800 dark:text-slate-200"}`}>
                            {opt.role}
                          </span>
                          <input
                            type="radio"
                            name="newRole"
                            value={opt.role}
                            checked={isSelected}
                            onChange={() => setFormRole(opt.role)}
                            className="hidden"
                          />
                          {isSelected && <Check size={14} className={opt.textCol} />}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {opt.desc}
                        </p>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition-all disabled:opacity-60"
                >
                  {createSubmitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Đang tạo...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Xác nhận cấp tài khoản</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CHỈNH SỬA TÀI KHOẢN */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chỉnh sửa thông tin tài khoản"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingUser(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Chỉnh sửa tài khoản (@{editingUser.username || editingUser.name})
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveEditUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Phòng ban</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  {departmentList.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Chức vụ</label>
                <input
                  type="text"
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {editSubmitting ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ĐẶT LẠI MẬT KHẨU */}
      {resetPwdUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Đặt lại mật khẩu tài khoản"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetPwdUser(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound size={16} className="text-purple-600" />
                <span>Đặt lại mật khẩu</span>
              </h3>
              <button
                type="button"
                onClick={() => setResetPwdUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveResetPassword} className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-500 dark:text-slate-400">
                Tài khoản: <strong className="text-slate-900 dark:text-white">{resetPwdUser.name || resetPwdUser.full_name}</strong> (@{resetPwdUser.username})
              </p>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Mật khẩu mới (tối thiểu 6 ký tự) *</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setResetPwdUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={resetPwdSubmitting}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {resetPwdSubmitting ? "Đang lưu..." : "Xác nhận đổi MK"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
