"use client";

import { useState, useEffect, useCallback } from "react";

export interface SalaryRecordPayload {
  user_id?: string | null;
  gross_salary: number;
  net_salary: number;
  insurance_amount: number;
  tax_amount: number;
  dependents: number;
  region: string;
  period?: string;
  calculation_direction?: "gross-to-net" | "net-to-gross";
  note?: string;
}

export interface SalaryRecord extends SalaryRecordPayload {
  id: string;
  created_at: string;
}

const LOCAL_STORAGE_KEY = "viettax_offline_salary_records";

export function useRealtimeSalary(options?: { userId?: string; limit?: number }) {
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "connected" | "disconnected">("connected");
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Tải danh sách lịch sử tính toán từ SQL Server API
  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (options?.userId) params.set("userId", options.userId);
      if (options?.limit) params.set("limit", String(options.limit));

      const res = await fetch(`/api/bang-luong?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Lỗi nạp dữ liệu từ máy chủ (${res.status})`);
      }

      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setRecords(json.data);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(json.data));
        setError(null);
        setRealtimeStatus("connected");
      } else {
        throw new Error(json.error || "Dữ liệu không hợp lệ");
      }
    } catch (err: unknown) {
      // Fallback LocalStorage nếu mất kết nối
      const cached = typeof window !== "undefined" ? localStorage.getItem(LOCAL_STORAGE_KEY) : null;
      if (cached) {
        try {
          setRecords(JSON.parse(cached));
        } catch {
          setRecords([]);
        }
      }
      setError(err instanceof Error ? err.message : "Đang dùng dữ liệu bộ nhớ cục bộ.");
      setRealtimeStatus("disconnected");
    } finally {
      setLoading(false);
    }
  }, [options?.userId, options?.limit]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // 2. Lưu bản ghi tính toán mới vào SQL Server
  const addRecord = async (payload: SalaryRecordPayload) => {
    try {
      setSyncing(true);
      const res = await fetch("/api/bang-luong", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        const offlineRecord: SalaryRecord = {
          ...payload,
          id: "temp_" + Date.now(),
          created_at: new Date().toISOString(),
        };
        setRecords((prev) => [offlineRecord, ...prev]);
        return { success: false, error: json.error, record: offlineRecord };
      }

      const savedRecord = json.data as SalaryRecord;
      setRecords((prev) => [savedRecord, ...prev]);
      return { success: true, error: null, record: savedRecord };
    } catch (err: unknown) {
      return { success: false, error: err };
    } finally {
      setSyncing(false);
    }
  };

  // 3. Xóa bản ghi
  const removeRecord = async (id: string) => {
    try {
      setSyncing(true);
      const res = await fetch(`/api/bang-luong?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Không thể xóa bản ghi");
        return false;
      }
      setRecords((prev) => prev.filter((r) => r.id !== id));
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Lỗi xóa bản ghi");
      return false;
    } finally {
      setSyncing(false);
    }
  };

  return {
    records,
    loading,
    syncing,
    realtimeStatus,
    error,
    addRecord,
    removeRecord,
    refresh: loadInitialData,
  };
}
