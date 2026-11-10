import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";

/**
 * Danh sách các đường dẫn công khai (không bắt buộc đăng nhập)
 */
const PUBLIC_PATHS = [
  "/dang-nhap",
  "/login",
  "/api/auth/login",
  "/api/auth/forgot-password",
  "/api/auth/me",
  "/api/auth/logout",
  "/api/xac-thuc/dang-nhap",
  "/api/xac-thuc/quen-mat-khau",
  "/api/xac-thuc/thong-tin-ca-nhan",
  "/api/xac-thuc/dang-xuat",
  "/api/kiem-tra-sqlserver",
  "/api/he-thong",
  "/api/bang-luong",
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return true;
  }
  // Bỏ qua tài nguyên tĩnh, manifest, icon và file hình ảnh
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/images/") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|css|js)$/i.test(pathname)
  ) {
    return true;
  }
  return false;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Cho phép truy cập không hạn chế vào các tài nguyên tĩnh và trang đăng nhập/auth
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // 2. Kiểm tra phiên đăng nhập từ cookie `company_session`
  const sessionCookie = request.cookies.get("company_session")?.value;
  const user = sessionCookie ? decodeSessionCookie(sessionCookie) : null;

  // 3. Nếu đã đăng nhập hợp lệ -> Cho phép truy cập
  if (user && (user.username || user.id)) {
    return NextResponse.next();
  }

  // 4. Nếu CHƯA đăng nhập:
  // - Nếu là yêu cầu API: Trả về lỗi 401 Unauthorized
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        success: false,
        message: "Yêu cầu đăng nhập. Bạn cần đăng nhập tài khoản nhân viên hoặc quản trị để truy cập hệ thống.",
      },
      { status: 401 }
    );
  }

  // - Nếu là trang giao diện: Tự động chuyển hướng về /dang-nhap kèm tham số redirect
  const loginUrl = new URL("/dang-nhap", request.url);
  const target = pathname + search;
  if (target && target !== "/" && target !== "/dang-nhap" && target !== "/login") {
    loginUrl.searchParams.set("redirect", target);
  }

  return NextResponse.redirect(loginUrl);
}

// Hỗ trợ cả 2 chuẩn xuất của Next.js (proxy và middleware) để tương thích tối đa
export const middleware = proxy;
export default proxy;

export const config = {
  matcher: [
    /*
     * Áp dụng kiểm tra bảo mật cho toàn bộ hệ thống ngoại trừ:
     * - _next/static (static chunks)
     * - _next/image (image optimization files)
     * - favicon.ico, manifest.json
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|robots.txt|sitemap.xml).*)",
  ],
};
