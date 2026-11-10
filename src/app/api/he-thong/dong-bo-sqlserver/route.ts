import { NextResponse } from "next/server";
import {
  syncBiDirectionalAll,
  seedTodayAttendanceForAllEmployees,
  pollRecentSqlPunchesAndAttendance,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { getSqlPool } from "@/lib/ket-noi-sqlserver";
import { ensureDataFile } from "@/lib/dich-vu/dich-vu-nhan-vien";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "sync-all";

    // 1. CHẾ ĐỘ PULL NHẸ: Kéo các lượt quẹt thẻ & chấm công mới từ SQL Server về Web (Realtime Polling)
    if (action === "pull") {
      const pullResult = await pollRecentSqlPunchesAndAttendance();
      return NextResponse.json({
        success: true,
        action: "pull",
        message: `Đã kiểm tra đồng bộ: +${pullResult.newPunches} quẹt thẻ mới, +${pullResult.newAttendance} chấm công mới từ SQL Server.`,
        data: pullResult,
        timestamp: new Date().toISOString(),
      });
    }

    // 2. CHẾ ĐỘ STATUS: Kiểm tra trạng thái kết nối & số lượng bản ghi 2 bên
    if (action === "status") {
      const pool = await getSqlPool();
      const store = ensureDataFile();

      const [empSql, deptSql, attSql, punchSql, leaveSql] = await Promise.all([
        pool.request().query("SELECT COUNT(*) as count FROM nhan_vien"),
        pool.request().query("SELECT COUNT(*) as count FROM phong_ban"),
        pool.request().query("SELECT COUNT(*) as count FROM cham_cong"),
        pool.request().query("SELECT COUNT(*) as count FROM nhat_ky_quet_the"),
        pool.request().query("SELECT COUNT(*) as count FROM nghi_phep"),
      ]);

      return NextResponse.json({
        success: true,
        action: "status",
        connected: true,
        server: "Microsoft SQL Server 2019 Local (Viettaxhelper)",
        counts: {
          nhan_vien: {
            sql: empSql.recordset[0]?.count ?? 0,
            local: store.employees.length,
          },
          phong_ban: {
            sql: deptSql.recordset[0]?.count ?? 0,
            local: (store.departments || []).length,
          },
          cham_cong: {
            sql: attSql.recordset[0]?.count ?? 0,
            local: store.attendance.length,
          },
          nhat_ky_quet_the: {
            sql: punchSql.recordset[0]?.count ?? 0,
            local: (store.raw_punch_logs || []).length,
          },
          nghi_phep: {
            sql: leaveSql.recordset[0]?.count ?? 0,
            local: (store.leave_records || []).length,
          },
        },
        timestamp: new Date().toISOString(),
      });
    }

    // 3. CHẾ ĐỘ SYNC-ALL: Đồng bộ 2 chiều toàn diện giữa dự án & SQL Server
    const syncResult = await syncBiDirectionalAll();
    const dateStr = searchParams.get("date") || "2026-11-02";
    const seedResult = await seedTodayAttendanceForAllEmployees(dateStr);

    return NextResponse.json({
      success: true,
      action: "sync-all",
      message: "Đồng bộ 2 chiều Dự án ⇄ SQL Server thành công 100%!",
      sync: syncResult,
      seedToday: seedResult,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      {
        success: false,
        message: "Lỗi đồng bộ CSDL SQL Server: " + error.message,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      date?: string;
      action?: string;
    };
    const dateStr = body?.date || "2026-11-02";

    if (body?.action === "pull") {
      const pullResult = await pollRecentSqlPunchesAndAttendance();
      return NextResponse.json({
        success: true,
        action: "pull",
        message: "Kéo dữ liệu từ SQL Server về dự án hoàn tất!",
        data: pullResult,
        timestamp: new Date().toISOString(),
      });
    }

    // Đồng bộ 2 chiều
    const syncResult = await syncBiDirectionalAll();

    // Khởi tạo ngày chỉ định
    const seedResult = await seedTodayAttendanceForAllEmployees(dateStr);

    return NextResponse.json({
      success: true,
      action: "sync-all",
      message: `Đồng bộ 2 chiều và cập nhật dữ liệu ngày ${dateStr} thành công!`,
      sync: syncResult,
      seed: seedResult,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      {
        success: false,
        message: "Lỗi thực thi đồng bộ: " + error.message,
      },
      { status: 500 }
    );
  }
}
