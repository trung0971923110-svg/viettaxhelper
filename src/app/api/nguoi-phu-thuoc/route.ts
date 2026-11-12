import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getDependentsList,
  saveDependentItem,
  deleteDependentItem,
  DependentItem,
} from "@/lib/dich-vu/dich-vu-nhan-vien";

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

  const roleUpper = String(user?.role || "").toUpperCase();
  const isAdminOrAccountant =
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ADMIN" ||
    roleUpper === "ACCOUNTANT" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01";

  try {
    let dependents = await getDependentsList();
    if (!isAdminOrAccountant) {
      const code = (user.employee_code || user.username || "").trim().toUpperCase();
      dependents = dependents.filter(
        (d) => d.employeeCode?.trim().toUpperCase() === code
      );
    }
    return NextResponse.json({ success: true, dependents });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Lỗi khi lấy danh sách người phụ thuộc",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const item = body as DependentItem;

    if (!item.dependentName || !item.employeeCode) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin người phụ thuộc hoặc mã nhân viên" },
        { status: 400 }
      );
    }

    const isAdminOrAccountant =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN" ||
      String(user.role || "").toUpperCase() === "ADMIN" ||
      String(user.role || "").toUpperCase() === "ACCOUNTANT" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    if (!item.id || typeof item.id !== "string" || !item.id.trim()) {
      item.id = `npt-${Date.now()}`;
    }

    // Chống IDOR: Nhân viên thường chỉ được phép đăng ký/sửa NPT của chính mình, không được ghi đè ID của người khác
    if (!isAdminOrAccountant) {
      const userCode = (user.employee_code || "").trim().toUpperCase();
      const itemCode = (item.employeeCode || "").trim().toUpperCase();
      if (!userCode || itemCode !== userCode) {
        return NextResponse.json(
          { success: false, message: "Bạn chỉ có quyền đăng ký người phụ thuộc cho chính hồ sơ của mình." },
          { status: 403 }
        );
      }
      const existingList = await getDependentsList();
      const conflictItem = existingList.find((d) => d.id === item.id);
      if (conflictItem && (conflictItem.employeeCode || "").trim().toUpperCase() !== userCode) {
        return NextResponse.json(
          { success: false, message: "Không có quyền cập nhật hồ sơ người phụ thuộc của nhân viên khác." },
          { status: 403 }
        );
      }
      // Nhân viên thường gửi đơn mặc định ở trạng thái chờ duyệt hồ sơ
      item.status = "PENDING_DOCS";
      item.documentsStatus = "SUBMITTED";
    }

    const saved = await saveDependentItem(item);
    return NextResponse.json({ success: true, dependent: saved });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Lỗi khi lưu thông tin người phụ thuộc",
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

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã định danh người phụ thuộc cần xóa" },
        { status: 400 }
      );
    }

    const isAdminOrAccountant =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN" ||
      String(user.role || "").toUpperCase() === "ADMIN" ||
      String(user.role || "").toUpperCase() === "ACCOUNTANT" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    // Chống IDOR: Nếu không phải Admin/Kế toán, kiểm tra quyền sở hữu bản ghi NPT trước khi xóa
    if (!isAdminOrAccountant) {
      const list = await getDependentsList();
      const target = list.find((d) => d.id === id);
      const userCode = (user.employee_code || "").trim().toUpperCase();
      if (target && (target.employeeCode || "").trim().toUpperCase() !== userCode) {
        return NextResponse.json(
          { success: false, message: "Bạn không có quyền xóa người phụ thuộc của nhân viên khác." },
          { status: 403 }
        );
      }
    }

    const success = await deleteDependentItem(id);
    return NextResponse.json({ success });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Lỗi khi xóa người phụ thuộc",
      },
      { status: 500 }
    );
  }
}
