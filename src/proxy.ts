import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Cho phép các tệp tĩnh, favicon, assets và toàn bộ API đi qua (API tự xác thực qua authorizeRoles)
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    pathname.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|css|js)$/)
  ) {
    return NextResponse.next();
  }

  // 2. Kiểm tra cookie phiên đăng nhập công ty
  const sessionCookie = request.cookies.get("company_session");
  let currentUser: any = null;

  if (sessionCookie?.value) {
    try {
      const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
      const user = JSON.parse(decoded);
      if (user && user.username) {
        currentUser = user;
      }
    } catch {
      currentUser = null;
    }
  }

  const isAuthenticated = !!currentUser;
  const isLoginPage = pathname === "/dang-nhap" || pathname === "/login";

  // 3. Nếu đã đăng nhập mà truy cập trang đăng nhập -> chuyển về trang chủ
  if (isAuthenticated && isLoginPage) {
    const redirectUrl = request.nextUrl.searchParams.get("redirect") || "/";
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  }

  // 4. Nếu chưa đăng nhập:
  if (!isAuthenticated) {
    if (isLoginPage) {
      return NextResponse.next();
    }
    const loginUrl = new URL("/dang-nhap", request.url);
    loginUrl.searchParams.set("redirect", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  // 5. Kiểm tra phân quyền: Quản trị (/quan-ly-nhan-su, /quan-ly) dành cho SUPER_ADMIN, ACCOUNTANT & DEPARTMENT_HEAD
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "admin";

  // Trang /admin chỉ dành riêng cho SUPER_ADMIN -> Chuyển về trang chủ nếu role khác
  if (pathname.startsWith("/admin")) {
    if (!isSuperAdmin) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const hasManagementAccess =
    isSuperAdmin ||
    currentUser?.role === "ACCOUNTANT" ||
    currentUser?.role === "accountant" ||
    currentUser?.role === "DEPARTMENT_HEAD" ||
    currentUser?.role === "manager" ||
    currentUser?.permissions?.includes("ALL") ||
    currentUser?.permissions?.includes("quan_ly_nhan_su") ||
    currentUser?.permissions?.includes("quan_ly_cham_cong");

  if (
    (pathname.startsWith("/quan-ly-nhan-su") || pathname.startsWith("/quan-ly")) &&
    !hasManagementAccess
  ) {
    // Nhân viên thông thường (EMPLOYEE) -> chuyển hướng về trang chấm công cá nhân
    return NextResponse.redirect(new URL("/cham-cong", request.url));
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    /*
     * Áp dụng bảo vệ toàn bộ website ngoại trừ các file tĩnh
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.json).*)",
  ],
};
