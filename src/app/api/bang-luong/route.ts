import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

function isElevatedRole(user: { role?: string; username?: string; employee_code?: string | null } | null): boolean {
  if (!user) return false;
  const r = String(user.role || "").toUpperCase();
  return (
    r === "SUPER_ADMIN" ||
    r === "ADMIN" ||
    r === "ACCOUNTANT" ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01"
  );
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedUserId = searchParams.get("userId");
    const limit = parseInt(searchParams.get("limit") || "30", 10);
    const isElevated = isElevatedRole(user);

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("limit", sql.Int, Number.isNaN(limit) ? 30 : limit);

    let query = `
      SELECT TOP (@limit) 
        id, user_id, calculation_direction, gross_salary, net_salary, 
        insurance_amount, tax_amount, dependents, region, period, note, created_at
      FROM bang_luong
    `;

    if (!isElevated) {
      req.input("selfUserId", sql.NVarChar(100), user.id || user.username || "");
      req.input("selfEmpCode", sql.NVarChar(100), user.employee_code || user.username || "");
      query += ` WHERE (user_id = @selfUserId OR employee_code = @selfEmpCode)`;
    } else if (requestedUserId) {
      req.input("userId", sql.NVarChar(100), requestedUserId);
      query += ` WHERE user_id = @userId`;
    }

    query += ` ORDER BY created_at DESC`;

    const result = await req.query(query);

    return NextResponse.json({
      success: true,
      data: result.recordset,
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }

    const body = await request.json();
    const pool = await getSqlPool();
    const req = pool.request();
    const elevated = isElevatedRole(user);
    const targetUserId = elevated ? (body.user_id || user.id || null) : (user.id || user.username || null);

    const id = body.id || (typeof crypto !== "undefined" ? crypto.randomUUID() : Date.now().toString());
    req.input("id", sql.NVarChar(100), String(id).slice(0, 100));
    req.input("user_id", sql.NVarChar(100), targetUserId ? String(targetUserId).slice(0, 100) : null);
    req.input("calculation_direction", sql.NVarChar(50), String(body.calculation_direction || "gross-to-net").slice(0, 50));
    req.input("gross_salary", sql.Decimal(18, 2), body.gross_salary ?? 0);
    req.input("net_salary", sql.Decimal(18, 2), body.net_salary ?? 0);
    req.input("insurance_amount", sql.Decimal(18, 2), body.insurance_amount ?? 0);
    req.input("tax_amount", sql.Decimal(18, 2), body.tax_amount ?? 0);
    req.input("dependents", sql.Int, body.dependents ?? 0);
    req.input("region", sql.NVarChar(50), String(body.region || "I").slice(0, 50));
    req.input("period", sql.NVarChar(50), String(body.period || "H1_2026").slice(0, 50));
    req.input("status", sql.NVarChar(50), elevated && body.status ? String(body.status).slice(0, 50) : "PERSONAL");
    req.input("note", sql.NVarChar(sql.MAX), body.note || null);

    const query = `
      INSERT INTO bang_luong (
        id, user_id, calculation_direction, gross_salary, net_salary, 
        insurance_amount, tax_amount, dependents, region, period, status, note, created_at
      )
      VALUES (
        @id, @user_id, @calculation_direction, @gross_salary, @net_salary, 
        @insurance_amount, @tax_amount, @dependents, @region, @period, @status, @note, GETDATE()
      );
      SELECT TOP 1 * FROM bang_luong WHERE id = @id;
    `;

    const result = await req.query(query);

    return NextResponse.json({
      success: true,
      data: result.recordset[0],
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Thiếu ID bản ghi cần xóa" }, { status: 400 });
    }

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);

    if (!isElevatedRole(user)) {
      req.input("selfUserId", sql.NVarChar(100), user.id || user.username || "");
      req.input("selfEmpCode", sql.NVarChar(100), user.employee_code || user.username || "");
      const delRes = await req.query(
        "DELETE FROM bang_luong WHERE id = @id AND (user_id = @selfUserId OR employee_code = @selfEmpCode)"
      );
      if ((delRes.rowsAffected?.[0] ?? 0) === 0) {
        return NextResponse.json({ success: false, error: "Không tìm thấy bản ghi hợp lệ để xóa" }, { status: 404 });
      }
    } else {
      await req.query("DELETE FROM bang_luong WHERE id = @id");
    }

    return NextResponse.json({ success: true, message: "Đã xóa bản ghi thành công" });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
