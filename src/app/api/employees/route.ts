import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getEmployees, createEmployee } from "@/lib/services/employee-service";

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
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const employees = await getEmployees();

  // Nếu là admin, trả về đầy đủ; nếu là nhân viên, ẩn mật khẩu
  const sanitized = employees.map((emp) => {
    if (user.role === "admin") return emp;
    const { password, ...rest } = emp;
    return rest;
  });

  return NextResponse.json({ employees: sanitized });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền tạo tài khoản nhân viên." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const result = await createEmployee(body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, employee: result.data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi xử lý thêm nhân viên" }, { status: 500 });
  }
}
