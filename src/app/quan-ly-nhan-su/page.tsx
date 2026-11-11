"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CircleNotch as Loader2 } from "@phosphor-icons/react";
import ErpManagementView from "@/components/quan-ly/giao-dien-quan-ly-erp";
import TrangThongTinCaNhan from "@/components/ca-nhan/trang-thong-tin-ca-nhan";
import { CompanyEmployee, Department } from "@/types/cham-cong";

import { useAuth } from "@/hooks/dung-xac-thuc";

export default function QuanLyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <p className="text-sm text-slate-500 font-medium">Đang tải Hệ thống Quản trị Nhân sự...</p>
          </div>
        </div>
      }
    >
      <QuanLyContent />
    </Suspense>
  );
}

function QuanLyContent() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const isElevated =
    Boolean(user) &&
    (isAdmin ||
      isSuperAdmin ||
      user?.role === "SUPER_ADMIN" ||
      user?.role === "admin" ||
      user?.role === "ADMIN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01");

  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");

  let initialTab: "nhan-vien" | "khai-bao-bo-phan" | "khai-bao-chuc-vu" = "nhan-vien";
  if (isElevated) {
    if (rawTab === "khai-bao-bo-phan" || rawTab === "phong-ban") {
      initialTab = "khai-bao-bo-phan";
    } else if (rawTab === "khai-bao-chuc-vu" || rawTab === "chuc-vu") {
      initialTab = "khai-bao-chuc-vu";
    }
  }

  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([
    {
      id: "dept-tech",
      code: "KT-TECH",
      name: "Phòng Kỹ Thuật",
      description: "Phát triển giải pháp công nghệ, hệ thống phần mềm và hạ tầng kỹ thuật",
    },
    {
      id: "dept-sales",
      code: "KD-SALES",
      name: "Phòng Kinh Doanh",
      description: "Phát triển thị trường, quan hệ đối tác, kinh doanh và tối ưu doanh thu",
    },
    {
      id: "dept-acc",
      code: "KT-FINANCE",
      name: "Phòng Kế Toán - Tài Chính",
      description: "Hạch toán kế toán, quản trị dòng tiền, chốt bảng lương & quyết toán thuế TNCN",
    },
    {
      id: "dept-hr",
      code: "HC-HR",
      name: "Phòng Hành Chính - Nhân Sự",
      description: "Quản trị nhân sự, tuyển dụng, chấm công, giải quyết chính sách & bảo hiểm",
    },
  ]);

  // Tải dữ liệu từ API
  const loadData = useCallback(async () => {
    try {
      const [empRes, deptRes] = await Promise.all([
        fetch("/api/nhan-vien"),
        fetch("/api/phong-ban"),
      ]);

      if (empRes.ok) {
        const d = await empRes.json();
        if (d.employees) {
          const nonAdmin = (d.employees as CompanyEmployee[]).filter((e) => {
            const r = String(e.role || "").toUpperCase();
            return r !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01";
          });
          if (!isElevated && user) {
            const ownList = nonAdmin.filter(
              (e) =>
                e.id === user.id ||
                (user.employee_code && e.employee_code === user.employee_code) ||
                e.username === user.username
            );
            setEmployees(ownList.length > 0 ? ownList : [user as unknown as CompanyEmployee]);
          } else {
            setEmployees(nonAdmin);
          }
        }
      }
      if (deptRes.ok) {
        const d = await deptRes.json();
        if (d.departments) setDepartments(d.departments);
      }
    } catch (err) {
      console.warn("Lỗi tải dữ liệu TAS-ERP:", err);
    }
  }, [isElevated, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveEmployee = async (empData: Partial<CompanyEmployee>): Promise<boolean> => {
    if (!isElevated && user && empData.id !== user.id && (!user.employee_code || empData.employee_code !== user.employee_code)) {
      alert("Bạn chỉ có quyền cập nhật thông tin cá nhân của chính mình!");
      return false;
    }
    try {
      const isExisting = employees.some((e) => e.id === empData.id);
      let res: Response | null = null;
      if (isExisting && empData.id) {
        res = await fetch(`/api/nhan-vien?id=${empData.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(empData),
        });
      } else if (isElevated) {
        res = await fetch("/api/nhan-vien", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(empData),
        });
      }
      if (!res || !res.ok) {
        const errData = await res?.json().catch(() => ({}));
        alert(errData?.error || errData?.message || "Không thể lưu thông tin nhân viên");
        return false;
      }
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("employee_updated", { detail: empData }));
      }
      return true;
    } catch (err) {
      console.warn("Lỗi lưu nhân viên:", err);
      alert("Lỗi kết nối máy chủ khi lưu thông tin nhân viên!");
      return false;
    }
  };

  const handleDeleteEmployee = async (empId: string): Promise<boolean> => {
    if (!isElevated) {
      alert("Bạn không có quyền xóa tài khoản nhân sự!");
      return false;
    }
    try {
      const res = await fetch(`/api/nhan-vien?id=${encodeURIComponent(empId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData?.error || errData?.message || "Không thể xóa tài khoản nhân viên!");
        return false;
      }
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("employee_updated", { detail: { id: empId } }));
      }
      return true;
    } catch (err) {
      console.warn("Lỗi xóa nhân viên:", err);
      alert("Lỗi kết nối máy chủ khi xóa nhân viên!");
      return false;
    }
  };

  if (!isElevated || rawTab === "ca-nhan" || rawTab === "profile") {
    return (
      <div className="w-full h-full flex-1 min-h-0 flex flex-col overflow-y-auto">
        <TrangThongTinCaNhan />
      </div>
    );
  }

  return (
    <div className="w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden">
      <ErpManagementView
        initialEmployees={employees}
        initialDepartments={departments}
        initialTab={initialTab}
        onSaveEmployee={handleSaveEmployee}
        onDeleteEmployee={handleDeleteEmployee}
        isAdmin={isElevated}
      />
    </div>
  );
}
