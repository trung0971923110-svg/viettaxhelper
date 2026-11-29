"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { CircleNotch as Loader2, WarningCircle, ArrowsClockwise } from "@phosphor-icons/react";
import ErpAttendanceView, { AttendanceTabType } from "@/components/cham-cong/giao-dien-cham-cong-erp";
import { AttendanceRecord, CompanyEmployee } from "@/types/cham-cong";
import { useAuth } from "@/hooks/dung-xac-thuc";

export default function ChamCongPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm text-slate-500 font-medium">Đang tải Hệ thống Quản lý Chấm công 2026...</p>
          </div>
        </div>
      }
    >
      <ChamCongContent />
    </Suspense>
  );
}

function ChamCongContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabRaw = searchParams.get("tab");
  const tabParam: AttendanceTabType | undefined =
    tabRaw === "don-tu" || tabRaw === "cham-cong-vang"
      ? "cham-cong-vang"
      : tabRaw === "du-lieu-vao-ra" || tabRaw === "cham-cong"
      ? "du-lieu-vao-ra"
      : (tabRaw as AttendanceTabType) || undefined;
  const empIdParam = searchParams.get("empId") || undefined;
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/dang-nhap?redirect=/cham-cong");
    }
  }, [authLoading, user, router]);

  // Tải dữ liệu nhân sự & chấm công từ API
  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      setLoadError(null);
      const [empRes, attRes] = await Promise.all([
        fetch("/api/nhan-vien", { cache: "no-store" }),
        fetch("/api/cham-cong", { cache: "no-store" }),
      ]);

      if (!empRes.ok && !attRes.ok) {
        throw new Error(`Không thể kết nối máy chủ chấm công (${empRes.status}/${attRes.status}).`);
      }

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi tải dữ liệu chấm công";
      console.warn("Lỗi tải dữ liệu chấm công:", err);
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadData();
    }

    // Lắng nghe cập nhật nhân sự từ module khác để tự động làm mới chấm công (Single Source of Truth)
    const handleEmployeeUpdated = () => {
      loadData();
    };
    window.addEventListener("employee_updated", handleEmployeeUpdated);
    return () => {
      window.removeEventListener("employee_updated", handleEmployeeUpdated);
    };
  }, [loadData, user]);

  if (authLoading || (!user && !loadError)) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Đang xác thực phiên làm việc...</p>
        </div>
      </div>
    );
  }

  if (loading && employees.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Đang tải Hệ thống Quản lý Chấm công Doanh nghiệp 2026...</p>
        </div>
      </div>
    );
  }

  if (loadError && employees.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 px-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-6 text-center space-y-3">
          <WarningCircle size={36} weight="duotone" className="mx-auto text-rose-600 dark:text-rose-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Không thể tải dữ liệu chấm công</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">{loadError}</p>
          <button
            type="button"
            onClick={() => loadData()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <ArrowsClockwise size={16} weight="bold" />
            <span>Thử lại</span>
          </button>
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
        initialEmployeeId={empIdParam}
        viewScope="attendance"
      />
    </div>
  );
}
