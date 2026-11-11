import { NextResponse } from "next/server";
import { createEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { encodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      username,
      password,
      full_name,
      email,
      phone,
      department,
      position,
    } = body;

    // 1. Kiểm tra các trường bắt buộc
    if (!username || !username.trim()) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập Tên đăng nhập." },
        { status: 400 }
      );
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { success: false, error: "Mật khẩu phải có ít nhất 6 ký tự." },
        { status: 400 }
      );
    }
    if (!full_name || !full_name.trim()) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập Họ và tên." },
        { status: 400 }
      );
    }

    const trimmedUsername = username.trim().toLowerCase();

    // 2. Tạo nhân viên / tài khoản người dùng qua employee-service (đồng bộ 2 chiều với Supabase & local)
    const result = await createEmployee({
      username: trimmedUsername,
      password,
      full_name: full_name.trim(),
      email: email?.trim() || `${trimmedUsername}@company.local`,
      phone: phone?.trim() || "",
      department: department || "Nhân sự",
      position: position || "Nhân viên",
      role: "EMPLOYEE",
      permissions: ["cham_cong", "xem_luong"],
      status: "active",
    });

    if (result.error || !result.data) {
      return NextResponse.json(
        { success: false, error: result.error || "Không thể tạo tài khoản." },
        { status: 400 }
      );
    }

    const createdEmp = result.data;

    // 3. Tự động thiết lập phiên đăng nhập sau khi đăng ký thành công
    const sessionUser = {
      id: createdEmp.id,
      username: createdEmp.username,
      role: createdEmp.role,
      full_name: createdEmp.full_name,
      employee_code: createdEmp.employee_code,
      department: createdEmp.department,
      position: createdEmp.position,
      email: createdEmp.email,
      phone: createdEmp.phone,
      permissions: createdEmp.permissions,
      createdAt: createdEmp.created_at,
    };

    const sessionValue = encodeSessionCookie(sessionUser);
    const response = NextResponse.json({
      success: true,
      user: sessionUser,
      message: "Đăng ký tài khoản thành công!",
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
  } catch (error: unknown) {
    console.error("Lỗi API đăng ký tài khoản:", error);
    return NextResponse.json(
      {
        success: false,
        error: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý đăng ký tài khoản trên máy chủ.",
      },
      { status: 500 }
    );
  }
}
