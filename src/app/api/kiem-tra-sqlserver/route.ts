import { NextResponse } from "next/server";
import { getSqlPool } from "@/lib/ket-noi-sqlserver";

export async function GET() {
  try {
    const pool = await getSqlPool();

    // 1. Lấy thông tin server
    const versionResult = await pool
      .request()
      .query("SELECT @@VERSION AS sql_version, GETDATE() AS server_time, DB_NAME() AS current_database");

    // 2. Thống kê số lượng dòng của tất cả các bảng tiếng Việt trong database Viettaxhelper
    const statsResult = await pool.request().query(`
      SELECT 
        t.name AS table_name, 
        p.rows AS total_rows 
      FROM sys.tables t 
      JOIN sys.partitions p ON t.object_id = p.object_id 
      WHERE p.index_id IN (0, 1) AND t.name != 'KiemTra'
      ORDER BY p.rows DESC
    `);

    // 3. Lấy mẫu 5 nhân viên
    const employeesResult = await pool.request().query(`
      SELECT TOP 5 id, employee_code, full_name, role, department, position, base_salary, status
      FROM nhan_vien
      ORDER BY full_name ASC
    `);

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
