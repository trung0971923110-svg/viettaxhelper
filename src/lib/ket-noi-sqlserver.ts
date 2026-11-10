import sql from "mssql";

/**
 * Cấu hình kết nối SQL Server 2019 Local
 * Hỗ trợ các biến môi trường DB_* và MSSQL_* trong .env.local
 */
const server = process.env.DB_SERVER || process.env.MSSQL_SERVER || "localhost";
const instanceName = process.env.DB_INSTANCE || process.env.MSSQL_INSTANCE;
const port = process.env.DB_PORT || process.env.MSSQL_PORT;

const sqlConfig: sql.config = {
  user: process.env.DB_USER || process.env.MSSQL_USER || "sa",
  password: process.env.DB_PASSWORD || process.env.MSSQL_PASSWORD || "",
  server,
  database: process.env.DB_NAME || process.env.MSSQL_DATABASE || "Viettaxhelper",
  port: port ? parseInt(port, 10) : 1433,
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
  options: {
    // Chỉ định instanceName nếu có cấu hình
    ...(instanceName ? { instanceName } : {}),
    encrypt: process.env.MSSQL_ENCRYPT === "true", // false cho môi trường local
    trustServerCertificate: process.env.MSSQL_TRUST_SERVER_CERTIFICATE !== "false", // Cho phép certificate tự ký
    enableArithAbort: true,
  },
};

// Singleton pool tránh cạn kiệt kết nối khi Next.js Fast Refresh
declare global {
  // eslint-disable-next-line no-var
  var _mssqlPool: sql.ConnectionPool | undefined;
}

let pool: sql.ConnectionPool;

/**
 * Lấy hoặc khởi tạo kết nối SQL Server Connection Pool
 */
export async function getSqlPool(): Promise<sql.ConnectionPool> {
  if (process.env.NODE_ENV === "development") {
    if (!global._mssqlPool || !global._mssqlPool.connected) {
      global._mssqlPool = await new sql.ConnectionPool(sqlConfig).connect();
    }
    return global._mssqlPool;
  }

  if (!pool || !pool.connected) {
    pool = await new sql.ConnectionPool(sqlConfig).connect();
  }
  return pool;
}

/**
 * Thực hiện truy vấn nhanh với tham số an toàn (Parametric Query)
 */
export async function executeSqlQuery<T = Record<string, unknown>>(
  queryStr: string,
  params?: Record<string, { type: sql.ISqlType; value: unknown }>
): Promise<T[]> {
  const activePool = await getSqlPool();
  const request = activePool.request();

  if (params) {
    for (const [key, param] of Object.entries(params)) {
      request.input(key, param.type, param.value);
    }
  }

  const result = await request.query(queryStr);
  return result.recordset as T[];
}

export { sql };
