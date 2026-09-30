"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import {
  Clock,
  Calendar,
  CheckCircle as CheckCircle2,
  WarningCircle as AlertCircle,
  UsersThree as Users,
  Shield,
  Table as FileSpreadsheet,
  DownloadSimple as Download,
  Funnel as Filter,
  MagnifyingGlass as Search,
  PencilSimple as Edit3,
  X,
  CircleNotch as Loader2,
  CaretRight as ChevronRight,
  Database,
  Buildings as Building,
  UserCheck,
  Timer,
  Coffee,
  Check,
  Copy,
} from "@phosphor-icons/react";
import { AttendanceRecord, CompanyEmployee, AttendanceStatus } from "@/types/attendance";
import ExcelJS from "exceljs";

export default function ChamCongPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN" || user?.role === "admin";

  // Tab: "ca_nhan" (Mọi người) hoặc "toan_cong_ty" (Chỉ Admin)
  const [activeTab, setActiveTab] = useState<"ca_nhan" | "toan_cong_ty">("ca_nhan");
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  // Tự động chuyển sang tab "toan_cong_ty" nếu là SUPER_ADMIN
  useEffect(() => {
    if (user && (user.role === "SUPER_ADMIN" || user.role === "admin")) {
      setActiveTab("toan_cong_ty");
    }
  }, [user]);

  // Dữ liệu chấm công
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Bộ lọc cho Admin
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [filterDept, setFilterDept] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal sửa chấm công (Admin)
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("on_time");
  const [editNote, setEditNote] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);

  // Modal hướng dẫn Supabase
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Đồng hồ chạy thời gian thực
  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Lấy dữ liệu chấm công
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      // 1. Tải bản ghi chấm công (SUPER_ADMIN xem toàn công ty)
      const url =
        isSuperAdmin && activeTab === "toan_cong_ty"
          ? `/api/attendance?month=${selectedMonth}`
          : isSuperAdmin
          ? `/api/attendance?month=${selectedMonth}`
          : `/api/attendance?month=${selectedMonth}&employeeId=${user?.id}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        // Loại bỏ mọi bản ghi liên quan đến Super Admin (nếu có)
        const validRecords = (data.records || []).filter((r: AttendanceRecord) => {
          return r.employee_code !== "ADMIN01" && !String(r.employee_name || "").includes("Super Admin");
        });
        setRecords(validRecords);
      }

      // 2. Nếu là admin, tải thêm danh sách nhân viên thực tế
      if (isSuperAdmin) {
        const empRes = await fetch("/api/employees");
        if (empRes.ok) {
          const empData = await empRes.json();
          const nonAdmin = (empData.employees || []).filter((e: CompanyEmployee) => {
            const r = String(e.role || "").toUpperCase();
            return r !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01";
          });
          setEmployees(nonAdmin);
        }
      }
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu chấm công:", err);
    } finally {
      setLoading(false);
    }
  }, [user, activeTab, selectedMonth, isSuperAdmin]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  // Tìm bản ghi chấm công của hôm nay
  const todayStr = new Date().toISOString().split("T")[0];
  const todayRecord = records.find(
    (r) => r.date === todayStr && r.employee_id === user?.id
  );

  // Xử lý Chấm công Vào
  const handleCheckIn = async () => {
    try {
      setActionLoading(true);
      setMessage(null);
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check_in", note }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: "success", text: data.message || "Chấm công vào thành công!" });
        setNote("");
        loadData();
      } else {
        setMessage({ type: "error", text: data.error || "Không thể chấm công vào" });
      }
    } catch {
      setMessage({ type: "error", text: "Lỗi kết nối máy chủ" });
    } finally {
      setActionLoading(false);
    }
  };

  // Xử lý Chấm công Ra
  const handleCheckOut = async () => {
    try {
      setActionLoading(true);
      setMessage(null);
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check_out", note }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: "success", text: data.message || "Chấm công ra ca thành công!" });
        setNote("");
        loadData();
      } else {
        setMessage({ type: "error", text: data.error || "Không thể chấm công ra" });
      }
    } catch {
      setMessage({ type: "error", text: "Lỗi kết nối máy chủ" });
    } finally {
      setActionLoading(false);
    }
  };

  // Admin lưu chỉnh sửa chấm công
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    try {
      setSaveLoading(true);
      const res = await fetch(`/api/attendance/${editingRecord.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          check_in_time: editCheckIn || null,
          check_out_time: editCheckOut || null,
          status: editStatus,
          note: editNote,
        }),
      });

      if (res.ok) {
        setMessage({ type: "success", text: "Đã cập nhật bản ghi chấm công!" });
        setEditingRecord(null);
        loadData();
      } else {
        const d = await res.json();
        setMessage({ type: "error", text: d.error || "Lỗi cập nhật" });
      }
    } catch {
      setMessage({ type: "error", text: "Lỗi kết nối máy chủ" });
    } finally {
      setSaveLoading(false);
    }
  };

  // Xuất bảng chấm công ra file Excel
  const handleExportExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet(`Chấm công ${selectedMonth}`);

      worksheet.columns = [
        { header: "Ngày", key: "date", width: 14 },
        { header: "Mã NV", key: "code", width: 12 },
        { header: "Họ và tên", key: "name", width: 25 },
        { header: "Phòng ban", key: "dept", width: 18 },
        { header: "Giờ vào", key: "in", width: 14 },
        { header: "Giờ ra", key: "out", width: 14 },
        { header: "Số giờ làm", key: "hours", width: 14 },
        { header: "Giờ OT", key: "ot", width: 12 },
        { header: "Trạng thái", key: "status", width: 16 },
        { header: "Ghi chú", key: "note", width: 25 },
      ];

      records.forEach((r) => {
        let statusText = "Đúng giờ";
        if (r.status === "late") statusText = "Đi muộn";
        if (r.status === "early_leave") statusText = "Về sớm";
        if (r.status === "on_leave") statusText = "Nghỉ phép";
        if (r.status === "absent") statusText = "Vắng mặt";

        worksheet.addRow({
          date: r.date,
          code: r.employee_code || "NV",
          name: r.employee_name || "Nhân viên",
          dept: r.department || "Nhân sự",
          in: r.check_in_time || "--:--",
          out: r.check_out_time || "--:--",
          hours: r.work_hours || 0,
          ot: r.ot_hours || 0,
          status: statusText,
          note: r.note || "",
        });
      });

      // Style header
      worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      worksheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF059669" },
      };

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Bang_Cham_Cong_${selectedMonth}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Lỗi xuất Excel:", err);
    }
  };

  // Tính thống kê cá nhân tháng này
  const personalStats = {
    workingDays: records.filter((r) => r.check_in_time).length,
    totalHours: records.reduce((sum, r) => sum + (Number(r.work_hours) || 0), 0),
    totalOt: records.reduce((sum, r) => sum + (Number(r.ot_hours) || 0), 0),
    lateCount: records.filter((r) => r.status === "late").length,
  };

  // Lọc bản ghi cho Admin
  const filteredRecords = records.filter((r) => {
    if (filterDept !== "all" && r.department !== filterDept) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = r.employee_name?.toLowerCase().includes(q);
      const matchCode = r.employee_code?.toLowerCase().includes(q);
      if (!matchName && !matchCode) return false;
    }
    return true;
  });

  const departments = Array.from(new Set(employees.map((e) => e.department).filter((d): d is string => !!d)));

  return (
    <div className="space-y-6">
      {/* 1. Header & Giới thiệu */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs font-bold mb-2">
            <Clock size={14} />
            <span>Hệ Thống Chấm Công Doanh Nghiệp</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Chấm Công & Quản Trị Ca Làm
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ghi nhận thời gian làm việc chuẩn xác, tự động tính giờ công & OT, đồng bộ đám mây Supabase.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <>
              <button
                onClick={() => setShowSqlModal(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all flex items-center gap-1.5"
                title="Xem mã SQL để tạo bảng trên Supabase"
              >
                <Database size={15} className="text-emerald-600" />
                <span>Mã SQL Supabase</span>
              </button>

              <Link
                href="/quan-ly-nhan-su"
                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
              >
                <Users size={15} />
                <span>Quản Lý Nhân Sự</span>
                <ChevronRight size={14} />
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Thông báo Alert */}
      {message && (
        <div
          className={`p-4 rounded-2xl text-xs sm:text-sm flex items-center justify-between gap-3 ${
            message.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span className="font-semibold">{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="text-slate-400 hover:text-slate-600 p-1">
            <X size={16} />
          </button>
        </div>
      )}

      {/* TAB CHUYỂN ĐỔI: Chấm công cá nhân vs Bảng chấm công toàn công ty (Admin) */}
      {isSuperAdmin && (
        <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl max-w-md">
          <button
            onClick={() => setActiveTab("ca_nhan")}
            className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === "ca_nhan"
                ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <UserCheck size={16} />
            <span>Chấm Công Của Tôi</span>
          </button>
          <button
            onClick={() => setActiveTab("toan_cong_ty")}
            className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === "toan_cong_ty"
                ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <Building size={16} />
            <span>Toàn Bộ Công Ty (Admin)</span>
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. TAB 1: CHẤM CÔNG CÁ NHÂN (EMPLOYEE + ADMIN)                           */}
      {/* ========================================================================= */}
      {activeTab === "ca_nhan" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI: BẢNG ĐIỀU KHIỂN CHẤM CÔNG VÀO / RA HÔM NAY */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 text-center relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />

              {/* Đồng hồ số thời gian thực */}
              <div className="mb-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                  Thời Gian Thực Tế
                </span>
                <div className="text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight my-2 font-mono tabular-nums">
                  {currentTime
                    ? currentTime.toLocaleTimeString("vi-VN", { hour12: false })
                    : "--:--:--"}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {currentTime
                    ? currentTime.toLocaleDateString("vi-VN", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : ""}
                </p>
              </div>

              {/* Trạng thái chấm công cá nhân (Không áp dụng cho SUPER_ADMIN) */}
              {isSuperAdmin ? (
                <div className="my-5 p-5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-center space-y-3">
                  <div className="size-11 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                    <Shield size={24} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Tài khoản Quản trị viên (Super Admin)
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Tài khoản này chỉ dùng để quản trị hệ thống và phân quyền. Quản trị viên không phải là người lao động: không có mã chấm công, không chấm công và không nằm trong danh sách tính lương.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab("toan_cong_ty")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer shadow-sm"
                  >
                    <span>Quản Trị Chấm Công Toàn Công Ty</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              ) : (
                <>
                  {/* Trạng thái hôm nay */}
                  <div className="my-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 text-left">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Nhân viên:</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {user?.full_name} ({user?.username})
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-slate-400 block mb-0.5">Giờ vào ca:</span>
                        <strong className="text-emerald-600 dark:text-emerald-400 text-sm font-bold font-mono tabular-nums">
                          {todayRecord?.check_in_time || "Chưa chấm vào"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Giờ ra ca:</span>
                        <strong className="text-blue-600 dark:text-blue-400 text-sm font-bold font-mono tabular-nums">
                          {todayRecord?.check_out_time || "Chưa chấm ra"}
                        </strong>
                      </div>
                    </div>
                    {todayRecord && (
                      <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500">Giờ làm tính được:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          {todayRecord.work_hours} giờ {todayRecord.ot_hours > 0 ? `(+${todayRecord.ot_hours}h OT)` : ""}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Nhập ghi chú */}
                  <div className="mb-4 text-left">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Ghi chú ca làm (Tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Ví dụ: Xin đi muộn 15p, Đăng ký OT..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  {/* Nút bấm Chấm công Vào & Ra */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleCheckIn}
                      disabled={actionLoading || !!todayRecord?.check_in_time}
                      className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <Timer size={16} />}
                      <span>{todayRecord?.check_in_time ? "Đã Vào Ca" : "Chấm Vào Ca"}</span>
                    </button>

                    <button
                      onClick={handleCheckOut}
                      disabled={actionLoading || !todayRecord?.check_in_time || !!todayRecord?.check_out_time}
                      className="py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <Coffee size={16} />}
                      <span>{todayRecord?.check_out_time ? "Đã Ra Ca" : "Chấm Ra Ca"}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-4">
                    Ca chuẩn: 08:30 - 17:30 (Nghỉ trưa 12:00 - 13:00). Sau 08:30 hệ thống tự tính là Đi muộn.
                  </p>
                </>
              )}
            </div>

            {/* Thống kê cá nhân trong tháng */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                Tổng Kết Tháng {selectedMonth}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900">
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block font-medium">Ngày công</span>
                  <strong className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                    {personalStats.workingDays}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900">
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 block font-medium">Tổng giờ làm</span>
                  <strong className="text-lg font-extrabold font-mono tabular-nums text-blue-700 dark:text-blue-300">
                    {personalStats.totalHours}h
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900">
                  <span className="text-[11px] text-purple-600 dark:text-purple-400 block font-medium">Giờ OT</span>
                  <strong className="text-lg font-extrabold font-mono tabular-nums text-purple-700 dark:text-purple-300">
                    {personalStats.totalOt}h
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900">
                  <span className="text-[11px] text-amber-600 dark:text-amber-400 block font-medium">Đi muộn</span>
                  <strong className="text-lg font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {personalStats.lateCount}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: LỊCH SỬ CHẤM CÔNG CÁ NHÂN THEO THÁNG */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-700">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar size={18} className="text-emerald-600" />
                <span>Nhật Ký Chấm Công Cá Nhân</span>
              </h2>

              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-slate-50 dark:bg-slate-900"
              />
            </div>

            {loading ? (
              <div className="py-16 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <Loader2 size={24} className="animate-spin text-emerald-600" />
                <span>Đang tải nhật ký chấm công...</span>
              </div>
            ) : records.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                Chưa có dữ liệu chấm công cho tháng {selectedMonth}. Hãy bấm "Chấm Vào Ca" để bắt đầu ngày làm việc.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-3 rounded-l-xl">Ngày</th>
                      <th className="py-3 px-3">Giờ Vào</th>
                      <th className="py-3 px-3">Giờ Ra</th>
                      <th className="py-3 px-3">Số giờ</th>
                      <th className="py-3 px-3">Trạng thái</th>
                      <th className="py-3 px-3 rounded-r-xl">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {records.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/30">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {r.date}
                        </td>
                        <td className="py-3 px-3 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          {r.check_in_time || "--:--"}
                        </td>
                        <td className="py-3 px-3 font-mono text-blue-600 dark:text-blue-400 font-bold">
                          {r.check_out_time || "--:--"}
                        </td>
                        <td className="py-3 px-3 font-medium">
                          {r.work_hours}h {r.ot_hours > 0 && <span className="text-purple-600">(+{r.ot_hours} OT)</span>}
                        </td>
                        <td className="py-3 px-3">
                          {r.status === "on_time" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                              Đúng giờ
                            </span>
                          )}
                          {r.status === "late" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                              Đi muộn
                            </span>
                          )}
                          {r.status === "early_leave" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                              Về sớm
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-500 max-w-[150px] truncate">
                          {r.note || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. TAB 2: BẢNG CHẤM CÔNG TOÀN CÔNG TY (DÀNH CHO ADMIN)                   */}
      {/* ========================================================================= */}
      {activeTab === "toan_cong_ty" && isSuperAdmin && (
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm space-y-6">
          {/* Bộ lọc & Công cụ Export */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-3">
              {/* Chọn tháng */}
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-xl text-xs">
                <Calendar size={14} className="text-slate-400" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-transparent font-semibold focus:outline-none"
                />
              </div>

              {/* Lọc phòng ban */}
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-xl text-xs">
                <Filter size={14} className="text-slate-400" />
                <select
                  value={filterDept}
                  onChange={(e) => setFilterDept(e.target.value)}
                  className="bg-transparent font-semibold focus:outline-none"
                >
                  <option value="all">Tất cả phòng ban</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tìm kiếm tên / mã */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm nhân viên, mã NV..."
                  className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none w-44 sm:w-56"
                />
              </div>
            </div>

            {/* Nút Xuất Excel */}
            <button
              onClick={handleExportExcel}
              className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-2 self-start md:self-auto"
            >
              <Download size={14} />
              <span>Xuất Báo Cáo Excel</span>
            </button>
          </div>

          {/* Bảng chấm công tổng thể */}
          {loading ? (
            <div className="py-20 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
              <Loader2 size={24} className="animate-spin text-emerald-600" />
              <span>Đang tải bảng chấm công toàn công ty...</span>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="py-20 text-center text-slate-400 text-xs">
              Không tìm thấy bản ghi chấm công nào phù hợp với bộ lọc trong tháng {selectedMonth}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-3 rounded-l-xl">Ngày</th>
                    <th className="py-3 px-3">Mã NV</th>
                    <th className="py-3 px-3">Nhân viên</th>
                    <th className="py-3 px-3">Phòng ban</th>
                    <th className="py-3 px-3">Giờ Vào</th>
                    <th className="py-3 px-3">Giờ Ra</th>
                    <th className="py-3 px-3">Số giờ</th>
                    <th className="py-3 px-3">Trạng thái</th>
                    <th className="py-3 px-3">Ghi chú</th>
                    <th className="py-3 px-3 rounded-r-xl text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {filteredRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/30">
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                        {r.date}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        {r.employee_code}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                        {r.employee_name}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{r.department}</td>
                      <td className="py-3 px-3 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        {r.check_in_time || "--:--"}
                      </td>
                      <td className="py-3 px-3 font-mono text-blue-600 dark:text-blue-400 font-bold">
                        {r.check_out_time || "--:--"}
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {r.work_hours}h {r.ot_hours > 0 && <span className="text-purple-600 font-bold">(+{r.ot_hours} OT)</span>}
                      </td>
                      <td className="py-3 px-3">
                        {r.status === "on_time" && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Đúng giờ
                          </span>
                        )}
                        {r.status === "late" && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                            Đi muộn
                          </span>
                        )}
                        {r.status === "early_leave" && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                            Về sớm
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500 max-w-[120px] truncate">
                        {r.note || "-"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            setEditingRecord(r);
                            setEditCheckIn(r.check_in_time || "");
                            setEditCheckOut(r.check_out_time || "");
                            setEditStatus(r.status);
                            setEditNote(r.note || "");
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-600 text-[11px] font-semibold transition-all inline-flex items-center gap-1"
                        >
                          <Edit3 size={12} />
                          <span>Chỉnh sửa</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL ADMIN CHỈNH SỬA BẢN GHI CHẤM CÔNG                                */}
      {/* ========================================================================= */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <button
              onClick={() => setEditingRecord(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X size={20} />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Điều Chỉnh Bản Ghi Chấm Công
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Nhân viên: <strong>{editingRecord.employee_name}</strong> - Ngày: {editingRecord.date}
            </p>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Giờ vào ca (HH:mm:ss)
                </label>
                <input
                  type="text"
                  value={editCheckIn}
                  onChange={(e) => setEditCheckIn(e.target.value)}
                  placeholder="08:30:00"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Giờ ra ca (HH:mm:ss)
                </label>
                <input
                  type="text"
                  value={editCheckOut}
                  onChange={(e) => setEditCheckOut(e.target.value)}
                  placeholder="17:30:00"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Trạng thái
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as AttendanceStatus)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
                >
                  <option value="on_time">Đúng giờ</option>
                  <option value="late">Đi muộn</option>
                  <option value="early_leave">Về sớm</option>
                  <option value="on_leave">Nghỉ phép</option>
                  <option value="absent">Vắng mặt</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú / Lý do điều chỉnh
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Admin duyệt quên chấm công..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={saveLoading}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5"
                >
                  {saveLoading && <Loader2 size={14} className="animate-spin" />}
                  <span>Lưu điều chỉnh</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL HƯỚNG DẪN SQL SUPABASE CHO ADMIN                                 */}
      {/* ========================================================================= */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 max-h-[85vh] flex flex-col">
            <button
              onClick={() => setShowSqlModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X size={20} />
            </button>

            <div className="mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Database className="text-emerald-600" size={20} />
                <span>Mã SQL Khởi Tạo Supabase</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Sao chép mã bên dưới và dán vào <strong>SQL Editor</strong> trên Supabase Dashboard của bạn để tạo bảng chấm công và nhân sự:
              </p>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-900 text-emerald-400 p-4 rounded-2xl font-mono text-xs mb-4 border border-slate-800">
              <pre>{`-- File: docs/supabase-attendance-schema.sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Bảng Nhân viên
CREATE TABLE IF NOT EXISTS public.company_employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    employee_code TEXT UNIQUE NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'employee',
    department TEXT DEFAULT 'Nhân sự',
    position TEXT DEFAULT 'Nhân viên',
    base_salary NUMERIC(15, 0) DEFAULT 10000000,
    permissions TEXT[] DEFAULT ARRAY['cham_cong', 'xem_luong'],
    status TEXT DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Bảng Chấm công
CREATE TABLE IF NOT EXISTS public.attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES public.company_employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    check_in_time TEXT,
    check_out_time TEXT,
    status TEXT DEFAULT 'on_time',
    work_hours NUMERIC(4, 2) DEFAULT 0,
    ot_hours NUMERIC(4, 2) DEFAULT 0,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE (employee_id, date)
);`}</pre>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.company_employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    employee_code TEXT UNIQUE NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'employee',
    department TEXT DEFAULT 'Nhân sự',
    position TEXT DEFAULT 'Nhân viên',
    base_salary NUMERIC(15, 0) DEFAULT 10000000,
    permissions TEXT[] DEFAULT ARRAY['cham_cong', 'xem_luong'],
    status TEXT DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES public.company_employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    check_in_time TEXT,
    check_out_time TEXT,
    status TEXT DEFAULT 'on_time',
    work_hours NUMERIC(4, 2) DEFAULT 0,
    ot_hours NUMERIC(4, 2) DEFAULT 0,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE (employee_id, date)
);`);
                  setCopiedSql(true);
                  setTimeout(() => setCopiedSql(false), 2000);
                }}
                className="py-2.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
              >
                {copiedSql ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedSql ? "Đã sao chép!" : "Sao chép toàn bộ SQL"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
