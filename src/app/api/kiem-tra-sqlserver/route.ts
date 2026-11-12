import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSqlPool } from "@/lib/ket-noi-sqlserver";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const user = decodeSessionCookie(cookieStore.get("company_session")?.value);
    const roleUpper = String(user?.role || "").toUpperCase();
    const isAdmin = Boolean(
      user &&
        (roleUpper === "SUPER_ADMIN" ||
          roleUpper === "ADMIN" ||
          user.username === "admin" ||
          user.employee_code === "ADMIN01")
    );

    const pool = await getSqlPool();

    // 1. Lấy thông tin kết nối cơ bản (Health Check)
    const versionResult = await pool
      .request()
      .query("SELECT GETDATE() AS server_time, DB_NAME() AS current_database");

    if (!isAdmin) {
      return NextResponse.json({
        success: true,
        message: "Đồng bộ và kết nối SQL Server 2019 (Viettaxhelper) thành công 100%!",
        database: versionResult.recordset[0]?.current_database,
        serverTime: versionResult.recordset[0]?.server_time,
      });
    }

    // 2. Chi tiết bảng và mẫu nhân viên CHỈ trả khi đã đăng nhập Admin / Super Admin
    const [statsResult, employeesResult] = await Promise.all([
      pool.request().query(`
        SELECT 
          t.name AS table_name, 
          p.rows AS total_rows 
        FROM sys.tables t 
        JOIN sys.partitions p ON t.object_id = p.object_id 
        WHERE p.index_id IN (0, 1) AND t.name != 'KiemTra'
        ORDER BY p.rows DESC
      `),
      pool.request().query(`
        SELECT TOP 5 id, employee_code, full_name, role, department, position, status
        FROM nhan_vien
        ORDER BY full_name ASC
      `),
    ]);

    return NextResponse.json({
      success: true,
      message: "Đồng bộ và kết nối SQL Server 2019 (Viettaxhelper) thành công 100%!",
      database: versionResult.recordset[0]?.current_database,
      serverTime: versionResult.recordset[0]?.server_time,
      tablesSummary: statsResult.recordset,
      sampleEmployees: employeesResult.recordset,
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json(
      {
        success: false,
        message: "Lỗi truy vấn SQL Server: " + err.message,
      },
      { status: 500 }
    );
  }
}
