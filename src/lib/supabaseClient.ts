import { createClient } from "@supabase/supabase-js";

// Đọc URL và Anon Key từ biến môi trường
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rgpurpmmsjsyqgnzbtrz.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_replace_with_your_actual_key";

export const isSupabaseConfigured = Boolean(
  supabaseAnonKey &&
  supabaseAnonKey !== "sb_publishable_replace_with_your_actual_key" &&
  !supabaseAnonKey.includes("replace_with_your_actual_key")
);

/**
 * Supabase client instance dùng cho toàn bộ ứng dụng VietTaxHelper
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Định nghĩa cấu trúc dữ liệu bản ghi tính thuế/lương
 */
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

/**
 * Lưu kết quả tính lương & thuế vào Supabase
 * @param record Thông tin bản ghi tính lương
 * @returns { data, error } Kết quả từ Supabase
 */
export async function saveSalaryRecord(record: SalaryRecordPayload) {
  try {
    const { data, error } = await supabase
      .from("salary_records")
      .insert([
        {
          user_id: record.user_id || null,
          gross_salary: record.gross_salary,
          net_salary: record.net_salary,
          insurance_amount: record.insurance_amount,
          tax_amount: record.tax_amount,
          dependents: record.dependents,
          region: record.region,
          period: record.period || "H1_2026",
          calculation_direction: record.calculation_direction || "gross-to-net",
          note: record.note || null,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Lỗi khi lưu kết quả tính thuế vào Supabase:", error.message);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (err) {
    console.error("Ngoại lệ khi gọi saveSalaryRecord:", err);
    return { data: null, error: err };
  }
}

/**
 * Lấy lịch sử các lần tính toán lương & thuế
 * @param options Bộ lọc lịch sử: userId (tùy chọn) và limit (mặc định 20)
 * @returns { data, error } Danh sách bản ghi lịch sử
 */
export async function getSalaryHistory(options?: {
  userId?: string;
  limit?: number;
}) {
  try {
    const limit = options?.limit ?? 20;
    let query = supabase
      .from("salary_records")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (options?.userId) {
      query = query.eq("user_id", options.userId);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Lỗi khi lấy lịch sử tính toán từ Supabase:", error.message);
      return { data: null, error };
    }

    return { data: data as SalaryRecord[], error: null };
  } catch (err) {
    console.error("Ngoại lệ khi gọi getSalaryHistory:", err);
    return { data: null, error: err };
  }
}

/**
 * Xóa một bản ghi tính lương theo ID
 */
export async function deleteSalaryRecord(id: string) {
  try {
    const { error } = await supabase
      .from("salary_records")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Lỗi khi xóa bản ghi:", error.message);
      return { success: false, error };
    }
    return { success: true, error: null };
  } catch (err) {
    console.error("Ngoại lệ khi gọi deleteSalaryRecord:", err);
    return { success: false, error: err };
  }
}

/**
 * Đăng ký lắng nghe sự kiện Realtime hai chiều trên bảng salary_records
 * @param onInsert Callback khi có bản ghi mới được thêm từ bất kỳ đâu
 * @param onUpdate Callback khi có bản ghi được sửa
 * @param onDelete Callback khi có bản ghi bị xóa
 * @returns Channel subscription để có thể unsubscribe khi component unmount
 */
export function subscribeToSalaryRecords(callbacks: {
  onInsert?: (newRecord: SalaryRecord) => void;
  onUpdate?: (updatedRecord: SalaryRecord) => void;
  onDelete?: (oldRecordId: string) => void;
  onStatusChange?: (status: string) => void;
}) {
  const channel = supabase
    .channel("realtime_salary_records_channel")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "salary_records" },
      (payload) => {
        callbacks.onInsert?.(payload.new as SalaryRecord);
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "salary_records" },
      (payload) => {
        callbacks.onUpdate?.(payload.new as SalaryRecord);
      }
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "salary_records" },
      (payload) => {
        callbacks.onDelete?.(payload.old?.id);
      }
    )
    .subscribe((status) => {
      callbacks.onStatusChange?.(status);
    });

  return channel;
}

