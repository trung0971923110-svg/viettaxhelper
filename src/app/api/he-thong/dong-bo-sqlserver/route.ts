import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import {
  syncBiDirectionalAll,
  seedTodayAttendanceForAllEmployees,
  pollRecentSqlPunchesAndAttendance,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { getSqlPool } from "@/lib/ket-noi-sqlserver";
import { ensureDataFile } from "@/lib/dich-vu/dich-vu-nhan-vien";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }
    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên mới có quyền truy cập chức năng đồng bộ SQL Server." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "pull";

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

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên mới có quyền đồng bộ toàn hệ thống." },
        { status: 403 }
      );
    }

    // 3. CHẾ ĐỘ SYNC-ALL: Đồng bộ SQL -> Local an toàn (không ghi đè ngược bản ghi đã xóa)
    const syncResult = await syncBiDirectionalAll();
    const shouldSeed = searchParams.get("seed") === "true";
    const dateStr = searchParams.get("date") || new Date().toISOString().slice(0, 10);
    const seedResult = shouldSeed ? await seedTodayAttendanceForAllEmployees(dateStr) : null;

    return NextResponse.json({
      success: true,
      action: "sync-all",
      message: "Đồng bộ Dự án ⇄ SQL Server thành công 100%!",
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
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      date?: string;
      action?: string;
      seed?: boolean;
    };
    const dateStr = body?.date || new Date().toISOString().slice(0, 10);

    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên mới có quyền đồng bộ toàn hệ thống." },
        { status: 403 }
      );
    }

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

    // Đồng bộ 2 chiều an toàn
    const syncResult = await syncBiDirectionalAll();

    // Chỉ seed ngày chỉ định khi được yêu cầu tường minh
    const seedResult = body?.seed ? await seedTodayAttendanceForAllEmployees(dateStr) : null;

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
