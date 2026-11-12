import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import {
  getSalaryAdvances,
  createSalaryAdvance,
  updateSalaryAdvanceFull,
  deleteSalaryAdvance,
} from "@/lib/dich-vu/dich-vu-nhan-vien";
import { cookies } from "next/headers";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );
  const isAccountant = String(user?.role || "").toUpperCase() === "ACCOUNTANT";

  try {
    let advances = await getSalaryAdvances();
    // Tài khoản dưới Admin và không phải Kế toán CHỈ được xem tạm ứng của chính mình
    if (!isAdmin && !isAccountant) {
      advances = advances.filter(
        (a) =>
          a.employee_id === user.id ||
          a.employee_id === (user as unknown as Record<string, unknown>).employee_id ||
          (user.employee_code && a.employee_code === user.employee_code) ||
          (user.username && a.employee_code === user.username.toUpperCase())
      );
    }
    return NextResponse.json({ success: true, advances });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi lấy danh sách tạm ứng" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  const roleUpper = String(user?.role || "").toUpperCase();
  const isAdmin =
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01";
  const isAccountant = roleUpper === "ACCOUNTANT";
  const isElevated = isAdmin || isAccountant;

  try {
    const body = await request.json();
    const action = body.action || (body.status && body.id ? "review" : "create");

    // 1. TẠO YÊU CẦU TẠM ỨNG MỚI (Nhân viên tạo cho mình, hoặc Admin tạo hộ)
    if (action === "create") {
      const targetEmpId = isElevated ? (body.employee_id || user.id) : (user.id || body.employee_id);
      const targetEmpCode = isElevated ? (body.employee_code || user.employee_code || "NV") : (user.employee_code || body.employee_code || "NV");
      const targetEmpName = isElevated ? (body.employee_name || user.full_name || "Nhân viên") : (user.full_name || user.username || body.employee_name || "Nhân viên");
      const targetEmpDept = isElevated ? (body.department || user.department || "Văn phòng") : (user.department || body.department || "Văn phòng");

      const isSelf =
        targetEmpId === user.id ||
        (user.employee_code && String(targetEmpCode).trim().toUpperCase() === String(user.employee_code).trim().toUpperCase()) ||
        (user.username && String(targetEmpCode).trim().toUpperCase() === String(user.username).trim().toUpperCase());

      // Kiểm tra bảo mật IDOR: Nhân viên thường không được tạo đơn cho người khác
      if (!isElevated && !isSelf) {
        return NextResponse.json(
          { success: false, message: "Bạn chỉ có thể tạo yêu cầu tạm ứng cho chính tài khoản của mình." },
          { status: 403 }
        );
      }

      if (!body.advance_amount || Number(body.advance_amount) <= 0) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập số tiền tạm ứng hợp lệ lớn hơn 0đ." },
          { status: 400 }
        );
      }

      const reqAmount = Number(body.advance_amount);
      const maxLimit = Number(body.max_advance_limit) || 0;
      const accruedDays = Number(body.accrued_days) || 0;

      // Chặn tạo đơn tạm ứng khi nhân viên chưa có ngày công tích lũy (0 công)
      if (accruedDays <= 0 && !isElevated) {
        return NextResponse.json(
          {
            success: false,
            message: "Bạn chưa có ngày công thực tế tích lũy trong tháng (0 công). Chính sách EWA chỉ cho phép tạm ứng khi đã có ngày làm việc thực tế.",
          },
          { status: 400 }
        );
      }

      if (maxLimit > 0 && reqAmount > maxLimit && !isElevated) {
        return NextResponse.json(
          {
            success: false,
            message: `Số tiền tạm ứng (${reqAmount.toLocaleString("vi-VN")} đ) vượt quá trần an toàn EWA (${maxLimit.toLocaleString("vi-VN")} đ - tối đa 70% lương công tích lũy). Vui lòng điều chỉnh lại số tiền để bảo đảm an toàn quỹ lương.`,
          },
          { status: 400 }
        );
      }

      const res = await createSalaryAdvance({
        employee_id: targetEmpId,
        employee_name: targetEmpName,
        employee_code: targetEmpCode,
        department: body.department || user.department || "Văn phòng",
        month: body.month || new Date().toISOString().slice(0, 7),
        accrued_days: Number(body.accrued_days) || 0,
        accrued_salary: Number(body.accrued_salary) || 0,
        max_advance_limit: Number(body.max_advance_limit) || 0,
        advance_amount: Number(body.advance_amount),
        reason: body.reason || "Tạm ứng chi phí sinh hoạt phát sinh",
        bank_name: body.bank_name,
        bank_account_number: body.bank_account_number,
        bank_account_name: body.bank_account_name,
        payout_method: body.payout_method || "bank_transfer",
        recovery_period: body.recovery_period || "current_month",
        fee_amount: Number(body.fee_amount) || 0,
        fee_payer: body.fee_payer || "company",
        actor_name: user.full_name || user.username || "Nhân viên",
        actor_role: roleUpper || "EMPLOYEE",
      });

      if (res.error) {
        return NextResponse.json({ success: false, message: res.error }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        data: res.data,
        message: "Đã gửi yêu cầu tạm ứng thành công. Quản lý sẽ phê duyệt trong vòng 24h.",
      });
    }

    // 2. PHÊ DUYỆT / CHỈNH SỬA / GIẢI NGÂN / TỪ CHỐI
    if (action === "review" || action === "update") {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ success: false, message: "Thiếu mã phiếu tạm ứng." }, { status: 400 });
      }

      const advances = await getSalaryAdvances();
      const existing = advances.find((a) => a.id === id);
      if (!existing) {
        return NextResponse.json({ success: false, message: "Không tìm thấy đơn tạm ứng." }, { status: 404 });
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

      const finalAmount = body.advance_amount !== undefined ? Number(body.advance_amount) : (body.amount !== undefined ? Number(body.amount) : undefined);
      const approvedAmt = isElevated && body.approved_amount !== undefined ? Number(body.approved_amount) : finalAmount;
      const targetLimit = Number(existing.max_advance_limit) || 0;
      const accruedDays = Number(existing.accrued_days || 0);

      // Chặn duyệt đơn khi nhân sự chưa có ngày công thực tế (0 công) để loại bỏ rủi ro âm lương
      if (
        isElevated &&
        (body.status === "approved" || body.status === "disbursed") &&
        (accruedDays <= 0 || targetLimit <= 0) &&
        !body.allow_overlimit_override
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể phê duyệt tạm ứng EWA cho nhân sự chưa có ngày công tích lũy trong kỳ (0 công). Rủi ro âm lương và nợ khó đòi!",
          },
          { status: 400 }
        );
      }

      // Chặn duyệt vượt trần an toàn EWA (70% lương công tích lũy) để ngăn ngừa nợ khó đòi
      if (
        isElevated &&
        (body.status === "approved" || body.status === "disbursed") &&
        targetLimit > 0 &&
        approvedAmt !== undefined &&
        approvedAmt > targetLimit &&
        !body.allow_overlimit_override
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Số tiền duyệt (${approvedAmt.toLocaleString("vi-VN")} đ) vượt quá trần an toàn EWA (${targetLimit.toLocaleString("vi-VN")} đ - tối đa 70% công tích lũy). Rủi ro nợ khó đòi và thâm hụt quỹ lương nếu nhân viên nghỉ việc đột xuất!`,
          },
          { status: 400 }
        );
      }

      const reviewerName = isElevated ? (body.reviewer || user.full_name || user.username || "Quản trị viên") : (user.full_name || user.username || "Nhân viên");
      const reviewerRole = roleUpper || "EMPLOYEE";

      const res = await updateSalaryAdvanceFull({
        id,
        status: isElevated ? body.status : undefined,
        amount: finalAmount,
        advance_amount: finalAmount,
        approved_amount: isElevated && body.approved_amount !== undefined ? Number(body.approved_amount) : finalAmount,
        reason: body.reason,
        rejection_reason: isElevated ? body.rejection_reason : undefined,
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
          ? body.audit_note
          : `Nhân viên điều chỉnh số tiền: ${finalAmount ? finalAmount.toLocaleString("vi-VN") + " đ" : ""}`,
      });

      if (res.error) {
        return NextResponse.json({ success: false, message: res.error }, { status: 400 });
      }

      const status = res.data?.status;
      let message = `Đã cập nhật đơn tạm ứng`;
      if (status === "approved") {
        message = `Đã phê duyệt đơn tạm ứng (${(res.data?.approved_amount || 0).toLocaleString("vi-VN")} đ)`;
      } else if (status === "disbursed") {
        message = `Đã xác nhận giải ngân thành công (Mã GD: ${res.data?.transaction_code || "EWA"})`;
      } else if (status === "rejected") {
        message = `Đã từ chối đơn tạm ứng`;
      }

      return NextResponse.json({
        success: true,
        data: res.data,
        emailResult: res.emailResult,
        message,
      });
    }

    // 3. XÓA ĐƠN TẠM ỨNG
    if (action === "delete") {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ success: false, message: "Thiếu mã phiếu tạm ứng." }, { status: 400 });
      }

      const advances = await getSalaryAdvances();
      const existing = advances.find((a) => a.id === id);
      if (!existing) {
        return NextResponse.json({ success: false, message: "Không tìm thấy đơn tạm ứng." }, { status: 404 });
      }

      const isOwner =
        existing.employee_id === user.id ||
        (user.employee_code && String(existing.employee_code).trim().toUpperCase() === String(user.employee_code).trim().toUpperCase()) ||
        (user.username && String(existing.employee_code).trim().toUpperCase() === String(user.username).trim().toUpperCase());

      if (!isElevated) {
        if (!isOwner) {
          return NextResponse.json({ success: false, message: "Bạn chỉ có thể xóa đơn tạm ứng của chính mình." }, { status: 403 });
        }
        if (existing.status !== "pending" && existing.status !== "rejected") {
          return NextResponse.json({ success: false, message: "Không thể xóa đơn tạm ứng đã được duyệt hoặc giải ngân." }, { status: 400 });
        }
      }

      const delRes = await deleteSalaryAdvance(id);
      if (delRes.error) {
        return NextResponse.json({ success: false, message: delRes.error }, { status: 400 });
      }

      return NextResponse.json({ success: true, message: "Đã xóa đơn tạm ứng thành công." });
    }

    return NextResponse.json({ success: false, message: "Hành động không hợp lệ." }, { status: 400 });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý yêu cầu tạm ứng",
      },
      { status: 500 }
    );
  }
}
export async function PUT(request: Request) {
  return handleUpdateAdvance(request);
}

export async function PATCH(request: Request) {
  return handleUpdateAdvance(request);
}

async function handleUpdateAdvance(request: Request) {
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

  try {
    const body = await request.json();
    const { id, amount, advance_amount, approved_amount, reason, status, notes } = body;
    if (!id) {
      return NextResponse.json({ success: false, message: "Thiếu mã phiếu tạm ứng." }, { status: 400 });
    }

    const advances = await getSalaryAdvances();
    const existing = advances.find((a) => a.id === id);
    if (!existing) {
      return NextResponse.json({ success: false, message: "Không tìm thấy đơn tạm ứng." }, { status: 404 });
    }

    let normalizedStatus: "pending" | "approved" | "disbursed" | "rejected" | undefined;
    if (status) {
      const s = String(status).toLowerCase();
      if (s === "pending") normalizedStatus = "pending";
      else if (s === "approved") normalizedStatus = "approved";
      else if (s === "disbursed" || s === "paid") normalizedStatus = "disbursed";
      else if (s === "rejected") normalizedStatus = "rejected";
    }

    const userEmpId = String(user.id || "").trim().toLowerCase();
    const userEmpCode = String(user.employee_code || "").trim().toUpperCase();
    const isOwner =
      (userEmpId && String(existing.employee_id || "").trim().toLowerCase() === userEmpId) ||
      (userEmpCode && String(existing.employee_code || "").trim().toUpperCase() === userEmpCode);

    if (!isElevated) {
      const isSelfCancel = isOwner && existing.status === "pending" && normalizedStatus === "rejected";
      if (!isSelfCancel) {
        return NextResponse.json(
          { success: false, message: "Bạn không có quyền chỉnh sửa đơn tạm ứng này." },
          { status: 403 }
        );
      }
    }

    const finalAmount = amount !== undefined ? Number(amount) : (advance_amount !== undefined ? Number(advance_amount) : undefined);
    if (finalAmount !== undefined && (!Number.isFinite(finalAmount) || finalAmount <= 0)) {
      return NextResponse.json(
        { success: false, message: "Số tiền tạm ứng không hợp lệ (phải > 0đ)." },
        { status: 400 }
      );
    }

    const parsedApproved = approved_amount !== undefined ? Number(approved_amount) : undefined;
    if (parsedApproved !== undefined && (!Number.isFinite(parsedApproved) || parsedApproved < 0)) {
      return NextResponse.json(
        { success: false, message: "Số tiền duyệt không hợp lệ." },
        { status: 400 }
      );
    }

    const parsedFee = body.fee_amount !== undefined ? Number(body.fee_amount) : undefined;
    if (parsedFee !== undefined && (!Number.isFinite(parsedFee) || parsedFee < 0)) {
      return NextResponse.json(
        { success: false, message: "Phí giải ngân không hợp lệ." },
        { status: 400 }
      );
    }

    const effectiveApproved = parsedApproved ?? finalAmount ?? existing.approved_amount ?? existing.advance_amount;
    if (
      (normalizedStatus === "approved" || normalizedStatus === "disbursed") &&
      existing.max_advance_limit > 0 &&
      effectiveApproved > existing.max_advance_limit
    ) {
      return NextResponse.json(
        { success: false, message: `Số tiền duyệt (${effectiveApproved}) vượt quá hạn mức an toàn EWA (${existing.max_advance_limit}).` },
        { status: 400 }
      );
    }

    if (reason !== undefined && !String(reason).trim()) {
      return NextResponse.json(
        { success: false, message: "Lý do tạm ứng không được để trống." },
        { status: 400 }
      );
    }

    const reviewerName = body.reviewer || user.full_name || user.username || "Quản trị viên";
    const reviewerRole = roleUpper || "ADMIN";

    const res = await updateSalaryAdvanceFull({
      id,
      amount: finalAmount,
      advance_amount: finalAmount,
      approved_amount: parsedApproved !== undefined ? parsedApproved : finalAmount,
      status: normalizedStatus,
      reason: reason !== undefined ? String(reason).trim() : undefined,
      notes: notes || body.audit_note,
      rejection_reason: body.rejection_reason,
      recovery_period: body.recovery_period,
      fee_amount: parsedFee,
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

export async function DELETE(request: Request) {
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

  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id");
    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body?.id;
    }

    if (!id) {
      return NextResponse.json({ success: false, message: "Thiếu mã phiếu tạm ứng." }, { status: 400 });
    }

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
