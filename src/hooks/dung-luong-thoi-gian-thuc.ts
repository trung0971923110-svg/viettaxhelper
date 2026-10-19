"use client";

import { useState, useEffect, useCallback } from "react";
import {
  SalaryRecord,
  SalaryRecordPayload,
  getSalaryHistory,
  saveSalaryRecord,
  deleteSalaryRecord,
  subscribeToSalaryRecords,
  supabase,
  isSupabaseConfigured,
} from "@/lib/ket-noi-supabase";

const LOCAL_STORAGE_KEY = "viettax_offline_salary_records";

export function useRealtimeSalary(options?: { userId?: string; limit?: number }) {
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "connected" | "disconnected">(
    isSupabaseConfigured ? "connecting" : "disconnected"
  );
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Tải danh sách ban đầu từ Supabase
  const loadInitialData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      const cached = typeof window !== "undefined" ? localStorage.getItem(LOCAL_STORAGE_KEY) : null;
      if (cached) {
        try {
          setRecords(JSON.parse(cached));
        } catch {
          setRecords([]);
        }
      }
      setError("Chưa dán mã Anon Key thật của Supabase vào file .env.local. Dữ liệu đang lưu tạm trên trình duyệt (Chế độ Khách).");
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const { data, error: fetchError } = await getSalaryHistory({
        userId: options?.userId,
        limit: options?.limit ?? 30,
      });

      if (fetchError) {
        // Fallback đọc LocalStorage nếu mất kết nối
        const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (cached) {
          setRecords(JSON.parse(cached));
        }
        setError(fetchError instanceof Error ? fetchError.message : "Không thể kết nối Supabase, đang dùng dữ liệu offline.");
      } else if (data) {
        setRecords(data);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
        setError(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, [options?.userId, options?.limit]);

  // 2. Thiết lập Realtime Listener (Chiều 2: Supabase -> Web)
  useEffect(() => {
    loadInitialData();

    if (!isSupabaseConfigured) return;

    const channel = subscribeToSalaryRecords({
      onInsert: (newRecord) => {
        setRecords((prev) => {
          // Tránh trùng lặp nếu record đã tồn tại
          if (prev.some((r) => r.id === newRecord.id)) return prev;
          const updated = [newRecord, ...prev];
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
          return updated;
        });
      },
      onUpdate: (updatedRecord) => {
        setRecords((prev) => {
          const updated = prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r));
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
          return updated;
        });
      },
      onDelete: (deletedId) => {
        setRecords((prev) => {
          const updated = prev.filter((r) => r.id !== deletedId);
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
          return updated;
        });
      },
      onStatusChange: (status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        } else if (status === "CLOSED" || status === "TIMED_OUT") {
          setRealtimeStatus("disconnected");
        } else {
          setRealtimeStatus("connecting");
        }
      },
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadInitialData]);

  // 3. Chiều 1: Web -> Supabase (Lưu bản ghi tính toán mới)
  const addRecord = async (payload: SalaryRecordPayload) => {
    try {
      setSyncing(true);
      const { data, error: insertError } = await saveSalaryRecord(payload);

      if (insertError) {
        // Lưu tạm vào LocalStorage nếu lỗi mạng
        const offlineRecord: SalaryRecord = {
          ...payload,
          id: "temp_" + Date.now(),
          created_at: new Date().toISOString(),
        };
        setRecords((prev) => [offlineRecord, ...prev]);
        return { success: false, error: insertError, record: offlineRecord };
      }

      return { success: true, error: null, record: data };
    } catch (err: unknown) {
      return { success: false, error: err };
    } finally {
      setSyncing(false);
    }
  };

  // 4. Xóa bản ghi
  const removeRecord = async (id: string) => {
    try {
      setSyncing(true);
      const { success, error: delError } = await deleteSalaryRecord(id);
      if (!success) {
        setError(delError instanceof Error ? delError.message : "Không thể xóa bản ghi");
        return false;
      }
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
