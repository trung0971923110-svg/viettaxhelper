import sql from "mssql";

/**
 * Cấu hình kết nối SQL Server 2019 Local
 * Hỗ trợ các biến môi trường DB_* và MSSQL_* trong .env.local
 */
const server = process.env.DB_SERVER || process.env.MSSQL_SERVER || process.env.DB_HOST || "localhost";
const instanceName = process.env.DB_INSTANCE || process.env.MSSQL_INSTANCE;
const rawPort = process.env.DB_PORT || process.env.MSSQL_PORT;
const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : NaN;

const sqlConfig: sql.config = {
  user: process.env.DB_USER || process.env.MSSQL_USER || "sa",
  password: process.env.DB_PASSWORD || process.env.MSSQL_PASSWORD || "",
  server,
  database: process.env.DB_NAME || process.env.MSSQL_DATABASE || "Viettaxhelper",
  ...(!instanceName || Number.isFinite(parsedPort)
    ? { port: Number.isFinite(parsedPort) ? parsedPort : 1433 }
    : {}),
  connectionTimeout: 10000,
  requestTimeout: 15000,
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

// Singleton pool & connecting lock tránh mở nhiều kết nối trùng khi nhiều API chạy song song
declare global {
  // eslint-disable-next-line no-var
  var _mssqlPool: sql.ConnectionPool | undefined;
  // eslint-disable-next-line no-var
  var _mssqlPoolPromise: Promise<sql.ConnectionPool> | undefined;
}

let pool: sql.ConnectionPool | undefined;
let poolPromise: Promise<sql.ConnectionPool> | undefined;

export function resetSqlPool(): void {
  if (process.env.NODE_ENV === "development") {
    const oldPool = global._mssqlPool;
    global._mssqlPool = undefined;
    global._mssqlPoolPromise = undefined;
    if (oldPool && oldPool.connected) {
      oldPool.close().catch(() => {});
    }
    return;
  }
  const oldPool = pool;
  pool = undefined;
  poolPromise = undefined;
  if (oldPool && oldPool.connected) {
    oldPool.close().catch(() => {});
  }
}

function attachPoolLifecycle(connectedPool: sql.ConnectionPool): void {
  connectedPool.on("error", () => {
    resetSqlPool();
  });
}

function isTransientSqlError(err: unknown): boolean {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";
  const msg = err instanceof Error ? err.message : String(err || "");
  return (
    code === "ESOCKET" ||
    code === "ECONNRESET" ||
    code === "ECONNCLOSED" ||
    code === "ETIMEOUT" ||
    /connection is closed|failed to connect|socket hang up|econnreset|esocket/i.test(msg)
  );
}

/**
 * Lấy hoặc khởi tạo kết nối SQL Server Connection Pool (tự khôi phục nếu tunnel rớt)
 */
export async function getSqlPool(): Promise<sql.ConnectionPool> {
  if (process.env.NODE_ENV === "development") {
    if (global._mssqlPool?.connected) {
      return global._mssqlPool;
    }
    global._mssqlPool = undefined;
    if (!global._mssqlPoolPromise) {
      global._mssqlPoolPromise = new sql.ConnectionPool(sqlConfig)
        .connect()
        .then((connectedPool) => {
          global._mssqlPool = connectedPool;
          global._mssqlPoolPromise = undefined;
          attachPoolLifecycle(connectedPool);
          return connectedPool;
        })
        .catch((err) => {
          global._mssqlPool = undefined;
          global._mssqlPoolPromise = undefined;
          throw err;
        });
    }
    return global._mssqlPoolPromise;
  }

  if (pool?.connected) {
    return pool;
  }
  pool = undefined;
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(sqlConfig)
      .connect()
      .then((connectedPool) => {
        pool = connectedPool;
        poolPromise = undefined;
        attachPoolLifecycle(connectedPool);
        return connectedPool;
      })
      .catch((err) => {
        pool = undefined;
        poolPromise = undefined;
        throw err;
      });
  }
  return poolPromise;
}

/**
 * Thực hiện truy vấn nhanh với tham số an toàn (Parametric Query + tự retry 1 lần nếu rớt socket TCP)
 */
export async function executeSqlQuery<T = Record<string, unknown>>(
  queryStr: string,
  params?: Record<string, { type: sql.ISqlType; value: unknown }>
): Promise<T[]> {
  const runOnce = async (): Promise<T[]> => {
    const activePool = await getSqlPool();
    const request = activePool.request();

    if (params) {
      for (const [key, param] of Object.entries(params)) {
        request.input(key, param.type, param.value);
      }
    }

    const result = await request.query(queryStr);
    return result.recordset as T[];
  };

  try {
    return await runOnce();
  } catch (err) {
    if (isTransientSqlError(err)) {
      resetSqlPool();
      return await runOnce();
    }
    throw err;
  }
}

export { sql };
