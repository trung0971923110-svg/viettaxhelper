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
  if (!sessionCookie?.value) return null;
  try {
    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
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
