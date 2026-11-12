import { NextResponse } from "next/server";
import { getEmployeeByUsername } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { encodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password } = body;

    const trimmedUsername = (username || "").trim().toLowerCase();

    // 1. Tìm kiếm trong danh sách nhân sự (Supabase hoặc local store)
    const employee = await getEmployeeByUsername(trimmedUsername);

    if (employee) {
      if (employee.status === "locked" || employee.status === "inactive") {
        return NextResponse.json(
          { success: false, message: "Tài khoản nhân viên này đang bị tạm khóa hoặc ngừng hoạt động. Vui lòng liên hệ Quản trị viên." },
          { status: 403 }
        );
      }

      const isValidPassword =
        employee.password === password ||
        (employee.password && String(employee.password).trim() === String(password).trim()) ||
        ((employee as unknown as Record<string, unknown>).biometricPin && String((employee as unknown as Record<string, unknown>).biometricPin).trim() === String(password).trim());

      if (isValidPassword) {
        const sessionUser = {
          id: employee.id,
          username: employee.username,
          role: employee.role || (employee.username === "admin" ? "SUPER_ADMIN" : "EMPLOYEE"),
          full_name: employee.full_name,
          employee_code: employee.employee_code,
          department: employee.department,
          position: employee.position,
          email: employee.email || `${employee.username}@company.local`,
          phone: employee.phone || employee.phoneNumber || null,
          permissions: employee.permissions || (employee.username === "admin" ? ["ALL"] : ["cham_cong", "xem_luong"]),
          createdAt: employee.created_at || new Date().toISOString(),
        };

        const sessionValue = encodeSessionCookie(sessionUser);
        const response = NextResponse.json({
          success: true,
          user: sessionUser,
          message: "Đăng nhập thành công",
        });

        response.cookies.set({
          name: "company_session",
          value: sessionValue,
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          path: "/",
          sameSite: "lax",
          maxAge: 60 * 60 * 24 * 30, // 30 ngày
        });

        return response;
      }
    }

    return NextResponse.json(
      {
        success: false,
        message: "Tên đăng nhập hoặc mật khẩu không chính xác",
      },
      { status: 401 }
    );
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? error.message : undefined) || "Lỗi xử lý yêu cầu đăng nhập",
      },
      { status: 500 }
    );
  }
}
