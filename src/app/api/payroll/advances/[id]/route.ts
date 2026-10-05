import { NextResponse } from "next/server";
import {
  getSalaryAdvances,
  updateSalaryAdvanceFull,
  deleteSalaryAdvance,
} from "@/lib/services/employee-service";
import { cookies } from "next/headers";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  try {
    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  const { id } = await context.params;
  const advances = await getSalaryAdvances();
  const advance = advances.find((a) => a.id === id);

  if (!advance) {
    return NextResponse.json({ success: false, message: "Không tìm thấy đơn tạm ứng" }, { status: 404 });
  }

  const roleUpper = String(user?.role || "").toUpperCase();
  const isElevated =
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ADMIN" ||
    roleUpper === "ACCOUNTANT" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01";

  if (!isElevated && advance.employee_id !== user.id && advance.employee_code !== user.employee_code) {
    return NextResponse.json({ success: false, message: "Bạn không có quyền xem đơn này" }, { status: 403 });
  }

  return NextResponse.json({ success: true, advance });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleUpdate(request, context);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleUpdate(request, context);
}

async function handleUpdate(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  const roleUpper = String(user?.role || "").toUpperCase();
  const isElevated =
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ADMIN" ||
    roleUpper === "ACCOUNTANT" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01";

  if (!isElevated) {
    return NextResponse.json(
      { success: false, message: "Bạn không có quyền chỉnh sửa đơn tạm ứng." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ success: false, message: "Thiếu ID đơn tạm ứng" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const { amount, advance_amount, approved_amount, reason, status, notes } = body;

    const finalAmount = amount !== undefined ? Number(amount) : (advance_amount !== undefined ? Number(advance_amount) : undefined);
    if (finalAmount !== undefined && finalAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "Số tiền tạm ứng phải lớn hơn 0đ." },
        { status: 400 }
      );
    }

    if (reason !== undefined && !String(reason).trim()) {
      return NextResponse.json(
        { success: false, message: "Lý do tạm ứng không được để trống." },
        { status: 400 }
      );
    }

    let normalizedStatus: "pending" | "approved" | "disbursed" | "rejected" | undefined;
    if (status) {
      const s = String(status).toLowerCase();
      if (s === "pending") normalizedStatus = "pending";
      else if (s === "approved") normalizedStatus = "approved";
      else if (s === "disbursed" || s === "paid") normalizedStatus = "disbursed";
      else if (s === "rejected") normalizedStatus = "rejected";
    }

    const reviewerName = body.reviewer || user.full_name || user.username || "Quản trị viên";
    const reviewerRole = roleUpper || "ADMIN";

    const res = await updateSalaryAdvanceFull({
      id,
      amount: finalAmount,
      advance_amount: finalAmount,
      approved_amount: approved_amount !== undefined ? Number(approved_amount) : finalAmount,
      status: normalizedStatus,
      reason: reason !== undefined ? String(reason).trim() : undefined,
      notes: notes || body.audit_note,
      rejection_reason: body.rejection_reason,
      recovery_period: body.recovery_period,
      fee_amount: body.fee_amount !== undefined ? Number(body.fee_amount) : undefined,
      fee_payer: body.fee_payer,
      payout_method: body.payout_method,
      bank_name: body.bank_name,
      bank_account_number: body.bank_account_number,
      bank_account_name: body.bank_account_name,
      reviewer_name: reviewerName,
      reviewer_role: reviewerRole,
      audit_note: notes || body.audit_note,
    });

    if (res.error) {
      return NextResponse.json({ success: false, message: res.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: res.data,
      advance: res.data,
      emailResult: res.emailResult,
      message: "Cập nhật đơn tạm ứng thành công.",
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý cập nhật tạm ứng",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  const roleUpper = String(user?.role || "").toUpperCase();
  const isElevated =
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ADMIN" ||
    roleUpper === "ACCOUNTANT" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01";

  if (!isElevated) {
    return NextResponse.json(
      { success: false, message: "Chỉ Admin/Kế toán mới có quyền xóa đơn tạm ứng." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ success: false, message: "Thiếu ID đơn tạm ứng" }, { status: 400 });
  }

  try {
    const delRes = await deleteSalaryAdvance(id);
    if (delRes.error) {
      return NextResponse.json({ success: false, message: delRes.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Đã xóa đơn tạm ứng thành công." });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi xóa đơn tạm ứng",
      },
      { status: 500 }
    );
  }
}
