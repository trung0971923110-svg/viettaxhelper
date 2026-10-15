"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CircleNotch as Loader2 } from "@phosphor-icons/react";
import ErpManagementView from "@/components/management/erp-management-view";
import { CompanyEmployee, Department } from "@/types/attendance";

import { useAuth } from "@/hooks/use-auth";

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
        fetch("/api/employees"),
        fetch("/api/departments"),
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

  const handleSaveEmployee = async (empData: Partial<CompanyEmployee>) => {
    if (!isElevated && user && empData.id !== user.id && (!user.employee_code || empData.employee_code !== user.employee_code)) {
      alert("Bạn chỉ có quyền cập nhật thông tin cá nhân của chính mình!");
      return;
    }
    try {
      const isExisting = employees.some((e) => e.id === empData.id);
      if (isExisting && empData.id) {
        await fetch(`/api/employees?id=${empData.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(empData),
        });
      } else if (isElevated) {
        await fetch("/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(empData),
        });
      }
      await loadData();
    } catch (err) {
      console.warn("Lỗi lưu nhân viên:", err);
    }
  };

  const handleDeleteEmployee = async (empId: string) => {
    if (!isElevated) {
      alert("Bạn không có quyền xóa tài khoản nhân sự!");
      return;
    }
    try {
      await fetch(`/api/employees?id=${empId}`, {
        method: "DELETE",
      });
      await loadData();
    } catch (err) {
      console.warn("Lỗi xóa nhân viên:", err);
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col h-[calc(100dvh-5.5rem)] sm:h-[calc(100dvh-6.25rem)] max-h-[calc(100dvh-5.5rem)] sm:max-h-[calc(100dvh-6.25rem)] overflow-hidden">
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
