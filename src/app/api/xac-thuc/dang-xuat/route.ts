import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Đã đăng xuất thành công",
  });

  // Xóa cookie phiên đăng nhập
  response.cookies.set({
    name: "company_session",
    value: "",
    path: "/",
    maxAge: 0,
  });

  return response;
}
