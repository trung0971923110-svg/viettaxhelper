import { NextResponse } from "next/server";

export async function POST() {
  try {
    const response = NextResponse.json({
      success: true,
      message: "Đã đăng xuất thành công",
    });

    // Xóa cookie phiên đăng nhập với đầy đủ thuộc tính bảo mật
    response.cookies.set({
      name: "company_session",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi đăng xuất" },
      { status: 500 }
    );
  }
}
