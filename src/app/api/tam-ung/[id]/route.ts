import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import {
  getSalaryAdvances,
  updateSalaryAdvanceFull,
  deleteSalaryAdvance,
} from "@/lib/dich-vu/dich-vu-nhan-vien";
import { cookies } from "next/headers";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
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

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ success: false, message: "Thiếu ID đơn tạm ứng" }, { status: 400 });
  }

  const advances = await getSalaryAdvances();
  const existing = advances.find((a) => a.id === id);
  if (!existing) {
    return NextResponse.json({ success: false, message: "Không tìm thấy đơn tạm ứng" }, { status: 404 });
  }

  const isOwner =
    existing.employee_id === user.id ||
    (user.employee_code && String(existing.employee_code).trim().toUpperCase() === String(user.employee_code).trim().toUpperCase()) ||
    (user.username && String(existing.employee_code).trim().toUpperCase() === String(user.username).trim().toUpperCase());

  if (!isElevated) {
    if (!isOwner) {
      return NextResponse.json(
        { success: false, message: "Bạn chỉ có thể chỉnh sửa đơn tạm ứng của chính mình." },
        { status: 403 }
      );
    }
    if (existing.status !== "pending") {
      return NextResponse.json(
        { success: false, message: "Đơn tạm ứng đã được xử lý (đã duyệt/giải ngân/từ chối), không thể chỉnh sửa." },
        { status: 400 }
      );
    }
  }

  try {
    const body = await request.json();
    const { amount, advance_amount, approved_amount, reason, status, notes } = body;

    const finalAmount = amount !== undefined ? Number(amount) : (advance_amount !== undefined ? Number(advance_amount) : undefined);
    if (finalAmount !== undefined && (!Number.isFinite(finalAmount) || finalAmount <= 0)) {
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

    const reqStatusLower = status ? String(status).toLowerCase() : "";
    const isSelfCancel =
      !isElevated &&
      isOwner &&
      existing.status === "pending" &&
      (reqStatusLower === "rejected" || reqStatusLower === "cancelled");

    let normalizedStatus: "pending" | "approved" | "disbursed" | "rejected" | undefined;
    if (status && isElevated) {
      if (reqStatusLower === "pending") normalizedStatus = "pending";
      else if (reqStatusLower === "approved") normalizedStatus = "approved";
      else if (reqStatusLower === "disbursed" || reqStatusLower === "paid") normalizedStatus = "disbursed";
      else if (reqStatusLower === "rejected") normalizedStatus = "rejected";
    } else if (isSelfCancel) {
      normalizedStatus = "rejected";
    }

    const approvedAmt = isElevated && approved_amount !== undefined ? Number(approved_amount) : finalAmount;
    const targetLimit = Number(existing.max_advance_limit) || 0;

    // Chặn vượt trần an toàn EWA (70% lương công tích lũy) cho cả Admin duyệt lẫn nhân viên tự sửa đơn pending
    if (
      targetLimit > 0 &&
      finalAmount !== undefined &&
      !isElevated &&
      finalAmount > targetLimit
    ) {
      return NextResponse.json(
        {
          success: false,
          message: `Số tiền tạm ứng (${finalAmount.toLocaleString("vi-VN")} đ) vượt quá trần cho phép (${targetLimit.toLocaleString("vi-VN")} đ).`,
        },
        { status: 400 }
      );
    }

    if (
      isElevated &&
      (normalizedStatus === "approved" || normalizedStatus === "disbursed") &&
      targetLimit > 0 &&
      approvedAmt !== undefined &&
      approvedAmt > targetLimit &&
      !body.allow_overlimit_override
    ) {
      return NextResponse.json(
        {
          success: false,
          message: `Số tiền phê duyệt (${approvedAmt.toLocaleString("vi-VN")} đ) vượt quá trần an toàn EWA (${targetLimit.toLocaleString("vi-VN")} đ - tối đa 70% công tích lũy). Rủi ro thâm hụt quỹ lương và nợ khó đòi!`,
        },
        { status: 400 }
      );
    }

    const reviewerName = isElevated ? (body.reviewer || user.full_name || user.username || "Quản trị viên") : (user.full_name || user.username || "Nhân viên");
    const reviewerRole = roleUpper || "EMPLOYEE";

    const res = await updateSalaryAdvanceFull({
      id,
      amount: finalAmount,
      advance_amount: finalAmount,
      approved_amount: isElevated && approved_amount !== undefined ? Number(approved_amount) : finalAmount,
      status: normalizedStatus,
      reason: reason !== undefined ? String(reason).trim() : undefined,
      notes: isElevated ? (notes || body.audit_note) : undefined,
      rejection_reason: isElevated || isSelfCancel ? body.rejection_reason : undefined,
      recovery_period: body.recovery_period,
      fee_amount: isElevated && body.fee_amount !== undefined ? Number(body.fee_amount) : undefined,
      fee_payer: isElevated ? body.fee_payer : undefined,
      payout_method: isElevated ? body.payout_method : undefined,
      bank_name: body.bank_name,
      bank_account_number: body.bank_account_number,
      bank_account_name: body.bank_account_name,
      reviewer_name: reviewerName,
      reviewer_role: reviewerRole,
      audit_note: isElevated
        ? (notes || body.audit_note)
        : `Nhân viên điều chỉnh số tiền: ${finalAmount ? finalAmount.toLocaleString("vi-VN") + " đ" : ""}`,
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

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ success: false, message: "Thiếu ID đơn tạm ứng" }, { status: 400 });
  }

  const advances = await getSalaryAdvances();
  const existing = advances.find((a) => a.id === id);
  if (!existing) {
    return NextResponse.json({ success: false, message: "Không tìm thấy đơn tạm ứng" }, { status: 404 });
  }

  const isOwner =
    existing.employee_id === user.id ||
    (user.employee_code && String(existing.employee_code).trim().toUpperCase() === String(user.employee_code).trim().toUpperCase()) ||
    (user.username && String(existing.employee_code).trim().toUpperCase() === String(user.username).trim().toUpperCase());

  if (!isElevated) {
    if (!isOwner) {
      return NextResponse.json(
        { success: false, message: "Bạn chỉ có thể xóa đơn tạm ứng của chính mình." },
        { status: 403 }
      );
    }
    if (existing.status !== "pending" && existing.status !== "rejected") {
      return NextResponse.json(
        { success: false, message: "Không thể xóa đơn tạm ứng đã được phê duyệt hoặc giải ngân." },
        { status: 400 }
      );
    }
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
