import { NextResponse } from "next/server";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const limit = parseInt(searchParams.get("limit") || "30", 10);

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("limit", sql.Int, limit);

    let query = `
      SELECT TOP (@limit) 
        id, user_id, calculation_direction, gross_salary, net_salary, 
        insurance_amount, tax_amount, dependents, region, period, note, created_at
      FROM bang_luong
    `;

    if (userId) {
      req.input("userId", sql.NVarChar(100), userId);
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
    const body = await request.json();
    const pool = await getSqlPool();
    const req = pool.request();

    const id = body.id || (typeof crypto !== "undefined" ? crypto.randomUUID() : Date.now().toString());
    req.input("id", sql.NVarChar(100), id);
    req.input("user_id", sql.NVarChar, body.user_id || null);
    req.input("calculation_direction", sql.NVarChar(100), body.calculation_direction || "gross-to-net");
    req.input("gross_salary", sql.Decimal(18, 2), body.gross_salary || 0);
    req.input("net_salary", sql.Decimal(18, 2), body.net_salary || 0);
    req.input("insurance_amount", sql.Decimal(18, 2), body.insurance_amount || 0);
    req.input("tax_amount", sql.Decimal(18, 2), body.tax_amount || 0);
    req.input("dependents", sql.Int, body.dependents || 0);
    req.input("region", sql.NVarChar(100), body.region || "I");
    req.input("period", sql.NVarChar(100), body.period || "H1_2026");
    req.input("note", sql.NVarChar(sql.MAX), body.note || null);

    const query = `
      INSERT INTO bang_luong (
        id, user_id, calculation_direction, gross_salary, net_salary, 
        insurance_amount, tax_amount, dependents, region, period, note, created_at
      )
      VALUES (
        @id, @user_id, @calculation_direction, @gross_salary, @net_salary, 
        @insurance_amount, @tax_amount, @dependents, @region, @period, @note, GETDATE()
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
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Thiếu ID bản ghi cần xóa" }, { status: 400 });
    }

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);

    await req.query("DELETE FROM bang_luong WHERE id = @id");

    return NextResponse.json({ success: true, message: "Đã xóa bản ghi thành công" });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
