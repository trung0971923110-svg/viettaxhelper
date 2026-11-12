import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";

const CreatePayrollSchema = z.object({
  id: z.string().trim().max(100).optional(),
  user_id: z.string().trim().max(100).optional(),
  employee_code: z.string().trim().max(50).optional(),
  calculation_direction: z.enum(["gross-to-net", "net-to-gross", "GROSS_TO_NET", "NET_TO_GROSS"]).optional(),
  gross_salary: z.coerce.number().min(0).finite(),
  net_salary: z.coerce.number().min(0).finite(),
  insurance_amount: z.coerce.number().min(0).finite().optional(),
  tax_amount: z.coerce.number().min(0).finite().optional(),
  dependents: z.coerce.number().int().min(0).max(20).optional(),
  region: z.enum(["I", "II", "III", "IV"]).optional(),
  period: z.enum(["H1_2026", "H2_2026"]).optional(),
  status: z.enum(["PERSONAL", "DRAFT"]).optional(),
  note: z.string().max(2000).nullable().optional(),
});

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
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedUserId = searchParams.get("userId");
    const parsedLimit = parseInt(searchParams.get("limit") || "30", 10);
    const safeLimit = Number.isFinite(parsedLimit) ? Math.min(200, Math.max(1, parsedLimit)) : 30;
    const isElevated = isElevatedRole(user);

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("limit", sql.Int, safeLimit);

    let query = `
      SELECT TOP (@limit) 
        id, user_id, employee_code, calculation_direction, gross_salary, net_salary, 
        insurance_amount, tax_amount, dependents, region, period, status, note, created_at
      FROM bang_luong
    `;

    if (!isElevated) {
      req.input("selfUserId", sql.NVarChar(100), user.id || user.username || "__none__");
      req.input("selfEmpCode", sql.NVarChar(100), user.employee_code || user.username || "__none__");
      query += ` WHERE ((@selfUserId <> '__none__' AND user_id = @selfUserId) OR (@selfEmpCode <> '__none__' AND employee_code = @selfEmpCode))`;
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
    console.error("[GET /api/bang-luong] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: "Không thể tải lịch sử bảng lương từ CSDL" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = CreatePayrollSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Dữ liệu bảng lương không hợp lệ", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const body = parsed.data;
    const pool = await getSqlPool();
    const req = pool.request();
    const elevated = isElevatedRole(user);
    const targetUserId = elevated ? (body.user_id || user.id || null) : (user.id || user.username || null);
    const targetEmpCode = elevated ? (body.employee_code || user.employee_code || null) : (user.employee_code || user.username || null);

    // Không cho phép ghi đè ID bản ghi bảng lương doanh nghiệp cố định từ nhánh máy tính cá nhân
    const generatedId = typeof crypto !== "undefined" ? crypto.randomUUID() : `calc-${Date.now()}`;
    const safeId = elevated && body.id ? body.id : generatedId;

    req.input("id", sql.NVarChar(100), String(safeId).slice(0, 100));
    req.input("user_id", sql.NVarChar(100), targetUserId ? String(targetUserId).slice(0, 100) : null);
    req.input("employee_code", sql.NVarChar(50), targetEmpCode ? String(targetEmpCode).slice(0, 50) : null);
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
        id, user_id, employee_code, calculation_direction, gross_salary, net_salary, 
        insurance_amount, tax_amount, dependents, region, period, status, note, created_at
      )
      VALUES (
        @id, @user_id, @employee_code, @calculation_direction, @gross_salary, @net_salary, 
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
    console.error("[POST /api/bang-luong] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: "Không thể lưu lịch sử tính lương vào CSDL" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, message: "Thiếu ID bản ghi cần xóa" }, { status: 400 });
    }

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);

    if (!isElevatedRole(user)) {
      req.input("selfUserId", sql.NVarChar(100), user.id || user.username || "__none__");
      req.input("selfEmpCode", sql.NVarChar(100), user.employee_code || user.username || "__none__");
      // Chỉ cho phép nhân viên tự xóa các bản ghi tính lương cá nhân (PERSONAL), cấm xóa bảng lương doanh nghiệp/đã chốt
      const delRes = await req.query(`
        DELETE FROM bang_luong
        WHERE id = @id
          AND status = 'PERSONAL'
          AND ((@selfUserId <> '__none__' AND user_id = @selfUserId) OR (@selfEmpCode <> '__none__' AND employee_code = @selfEmpCode));
      `);
      if ((delRes.rowsAffected?.[0] ?? 0) === 0) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy bản ghi cá nhân hợp lệ để xóa" },
          { status: 404 }
        );
      }
    } else {
      const delRes = await req.query(`
        DELETE FROM bang_luong
        WHERE id = @id
          AND ISNULL(status, 'DRAFT') NOT IN ('LOCKED', 'PAID');
      `);
      if ((delRes.rowsAffected?.[0] ?? 0) === 0) {
        return NextResponse.json(
          { success: false, message: "Không thể xóa bản ghi không tồn tại hoặc đã khóa/đã chi trả (LOCKED/PAID)." },
          { status: 409 }
        );
      }
    }

    return NextResponse.json({ success: true, message: "Đã xóa bản ghi thành công" });
  } catch (error: unknown) {
    console.error("[DELETE /api/bang-luong] Lỗi:", error);
    return NextResponse.json({ success: false, message: "Lỗi máy chủ khi xóa bản ghi lương" }, { status: 500 });
  }
}
