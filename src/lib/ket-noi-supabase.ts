import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";

/**
 * File tương thích ngược: Supabase đã được gỡ bỏ hoàn toàn khỏi dự án.
 * Hệ thống sử dụng Microsoft SQL Server 2019 (Viettaxhelper) qua src/lib/ket-noi-sqlserver.ts.
 */
export const isSupabaseConfigured = false;

export type MockRow = {
  [key: string]: unknown;
  id?: string;
  username?: string;
  email?: string;
  full_name?: string;
  employee_code?: string;
  role?: string;
  department?: string;
  position?: string;
  phone_number?: string | null;
  phone?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  email_notifications?: boolean;
  sms_notifications?: boolean;
  created_at?: string;
  updated_at?: string;
  password?: string;
};

export interface MockQueryResult<T = MockRow> {
  data: T[] | null;
  error: { message: string } | null;
}

export interface MockSingleResult<T = MockRow> {
  data: T | null;
  error: { message: string } | null;
}

export interface MockQueryBuilder<T = MockRow> extends PromiseLike<MockQueryResult<T>> {
  select: (cols?: string) => MockQueryBuilder<T>;
  insert: (values: unknown) => MockQueryBuilder<T>;
  update: (values: unknown) => MockQueryBuilder<T>;
  delete: () => MockQueryBuilder<T>;
  upsert: (values: unknown, options?: unknown) => MockQueryBuilder<T>;
  eq: (col: string, val: unknown) => MockQueryBuilder<T>;
  neq: (col: string, val: unknown) => MockQueryBuilder<T>;
  gte: (col: string, val: unknown) => MockQueryBuilder<T>;
  lte: (col: string, val: unknown) => MockQueryBuilder<T>;
  or: (filter: string) => MockQueryBuilder<T>;
  ilike: (col: string, val: unknown) => MockQueryBuilder<T>;
  order: (col: string, options?: unknown) => MockQueryBuilder<T>;
  limit: (count: number) => Promise<{ data: T[]; error: { message: string } | null }>;
  range: (from: number, to: number) => Promise<{ data: T[]; error: { message: string } | null }>;
  maybeSingle: () => Promise<MockSingleResult<T>>;
  single: () => Promise<MockSingleResult<T>>;
  data?: T[] | null;
  error?: { message: string } | null;
}

const createMockBuilder = <T = MockRow>(): MockQueryBuilder<T> => {
  const defaultListResult: MockQueryResult<T> = { data: [], error: null };
  const defaultSingleResult: MockSingleResult<T> = { data: null, error: null };
  const builder: MockQueryBuilder<T> = {
    select: () => builder,
    insert: () => builder,
    update: () => builder,
    delete: () => builder,
    upsert: () => builder,
    eq: () => builder,
    neq: () => builder,
    gte: () => builder,
    lte: () => builder,
    or: () => builder,
    ilike: () => builder,
    order: () => builder,
    limit: async () => ({ data: [], error: null }),
    range: async () => ({ data: [], error: null }),
    maybeSingle: async () => defaultSingleResult,
    single: async () => defaultSingleResult,
    then: (onfulfilled, onrejected) => Promise.resolve(defaultListResult).then(onfulfilled, onrejected),
    data: [],
    error: null,
  };
  return builder;
};

export const supabase = {
  auth: {
    getUser: async () => ({ data: { user: null }, error: new Error("Supabase đã được gỡ bỏ khỏi dự án.") }),
    exchangeCodeForSession: async () => ({ data: { session: null, user: null }, error: new Error("Supabase đã được gỡ bỏ.") }),
  },
  from: (_table: string) => createMockBuilder(),
  channel: (_name: string) => ({
    on: function () {
      return this;
    },
    subscribe: (callback?: (status: string) => void) => {
      callback?.("CLOSED");
      return {};
    },
  }),
  removeChannel: (_channel: unknown) => {},
};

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
 * Lưu kết quả tính lương & thuế vào SQL Server bảng bang_luong
 */
export async function saveSalaryRecord(record: SalaryRecordPayload) {
  try {
    const pool = await getSqlPool();
    const id = typeof crypto !== "undefined" ? crypto.randomUUID() : `sal_${Date.now()}`;
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    req.input("user_id", sql.NVarChar, record.user_id || null);
    req.input("calc_dir", sql.NVarChar(100), record.calculation_direction || "gross-to-net");
    req.input("gross", sql.Decimal(18, 2), record.gross_salary);
    req.input("net", sql.Decimal(18, 2), record.net_salary);
    req.input("ins", sql.Decimal(18, 2), record.insurance_amount);
    req.input("tax", sql.Decimal(18, 2), record.tax_amount);
    req.input("dep", sql.Int, record.dependents || 0);
    req.input("reg", sql.NVarChar(100), record.region || "I");
    req.input("period", sql.NVarChar(100), record.period || "H1_2026");
    req.input("note", sql.NVarChar(sql.MAX), record.note || null);

    const result = await req.query(`
      INSERT INTO bang_luong (
        id, user_id, calculation_direction, gross_salary, net_salary,
        insurance_amount, tax_amount, dependents, region, period, note, created_at
      )
      VALUES (
        @id, @user_id, @calc_dir, @gross, @net,
        @ins, @tax, @dep, @reg, @period, @note, GETDATE()
      );
      SELECT TOP 1 * FROM bang_luong WHERE id = @id;
    `);

    return { data: result.recordset[0] as SalaryRecord, error: null };
  } catch (err: unknown) {
    console.error("Lỗi khi lưu kết quả tính thuế vào SQL Server:", err);
    return { data: null, error: err };
  }
}

/**
 * Lấy lịch sử các lần tính toán lương & thuế từ SQL Server bảng bang_luong
 */
export async function getSalaryHistory(options?: {
  userId?: string;
  limit?: number;
}) {
  try {
    const limit = options?.limit ?? 30;
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("limit", sql.Int, limit);

    let query = `
      SELECT TOP (@limit) 
        id, user_id, calculation_direction, gross_salary, net_salary,
        insurance_amount, tax_amount, dependents, region, period, note, created_at
      FROM bang_luong
    `;

    if (options?.userId) {
      req.input("userId", sql.NVarChar(100), options.userId);
      query += ` WHERE user_id = @userId`;
    }

    query += ` ORDER BY created_at DESC;`;

    const result = await req.query(query);
    return { data: result.recordset as SalaryRecord[], error: null };
  } catch (err: unknown) {
    console.error("Lỗi khi lấy lịch sử tính toán từ SQL Server:", err);
    return { data: null, error: err };
  }
}

/**
 * Xóa một bản ghi tính lương theo ID từ SQL Server bảng bang_luong
 */
export async function deleteSalaryRecord(id: string) {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM bang_luong WHERE id = @id;");
    return { success: true, error: null };
  } catch (err: unknown) {
    console.error("Lỗi khi xóa bản ghi trên SQL Server:", err);
    return { success: false, error: err };
  }
}

/**
 * Đăng ký lắng nghe sự kiện
 */
export function subscribeToSalaryRecords(callbacks: {
  onInsert?: (newRecord: SalaryRecord) => void;
  onUpdate?: (updatedRecord: SalaryRecord) => void;
  onDelete?: (oldRecordId: string) => void;
  onStatusChange?: (status: string) => void;
}) {
  callbacks.onStatusChange?.("connected");
  return { unsubscribe: () => {} };
}
