"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CircleNotch as Loader2 } from "@phosphor-icons/react";
import ErpAttendanceView, { AttendanceTabType } from "@/components/cham-cong/giao-dien-cham-cong-erp";
import { AttendanceRecord, CompanyEmployee } from "@/types/cham-cong";

export default function HeThongPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <p className="text-sm text-slate-500 font-medium">Đang tải Cấu hình Hệ thống 2026...</p>
          </div>
        </div>
      }
    >
      <HeThongContent />
    </Suspense>
  );
}

function HeThongContent() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const tabParam: AttendanceTabType =
    rawTab === "khai-bao-lich-trinh" ||
    rawTab === "khai-bao-nghi-vang" ||
    rawTab === "khai-bao-ca" ||
    rawTab === "khai-bao-ngay-le" ||
    rawTab === "nguon-du-lieu"
      ? (rawTab as AttendanceTabType)
      : "khai-bao-ca";

  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Tải dữ liệu nhân sự & chấm công từ API
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [empRes, attRes] = await Promise.all([
        fetch("/api/nhan-vien"),
        fetch("/api/cham-cong"),
      ]);

      if (empRes.ok) {
        const d = await empRes.json();
        if (d.employees) {
          const nonAdmin = (d.employees as CompanyEmployee[]).filter((e) => {
            const r = String(e.role || "").toUpperCase();
            return r !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01";
          });
          setEmployees(nonAdmin);
        }
      }

      if (attRes.ok) {
        const d = await attRes.json();
        if (d.records) {
          const validRecords = (d.records as AttendanceRecord[]).filter((r) => {
            return r.employee_code !== "ADMIN01" && !String(r.employee_name || "").includes("Super Admin");
          });
          setAttendanceRecords(validRecords);
        }
      }
    } catch (err) {
      console.warn("Lỗi tải dữ liệu hệ thống:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading && employees.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Đang tải Cấu hình Ca & Lịch trình Hệ thống 2026...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex-1 flex flex-col pb-8">
      <ErpAttendanceView
        employees={employees}
        attendanceRecords={attendanceRecords}
        onRefreshData={loadData}
        initialTab={tabParam}
        viewScope="system"
      />
    </div>
  );
}
