import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

interface SessionUser {
  id?: string;
  username: string;
  role?: string;
  [key: string]: unknown;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Cho phép các tệp tĩnh, favicon, assets, fonts và manifest đi qua
  if (
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    pathname.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next();
  }

  // 2. Kiểm tra cookie phiên đăng nhập công ty
  const sessionCookie = request.cookies.get("company_session");
  let currentUser: SessionUser | null = null;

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

  // 3. Cho phép các API công khai của hệ thống xác thực (đăng nhập, đăng ký, đăng xuất, kiểm tra session, quên mật khẩu)
  const isPublicAuthApi =
    pathname.startsWith("/api/auth/login") ||
    pathname.startsWith("/api/auth/register") ||
    pathname.startsWith("/api/auth/logout") ||
    pathname.startsWith("/api/auth/me") ||
    pathname.startsWith("/api/auth/forgot-password");

  if (isPublicAuthApi) {
    return NextResponse.next();
  }

  // 4. Nếu người dùng CHƯA đăng nhập:
  if (!isAuthenticated) {
    // Nếu đang truy cập trang đăng nhập -> cho phép truy cập
    if (isLoginPage) {
      return NextResponse.next();
    }

    // Nếu là API request (không phải API auth) -> trả về 401 Unauthorized
    if (pathname.startsWith("/api")) {
      return NextResponse.json(
        {
          error: "Chưa đăng nhập",
          message: "Hệ thống nội bộ VietTaxHelper yêu cầu đăng nhập tài khoản trước khi truy cập.",
        },
        { status: 401 }
      );
    }

    // Bắt buộc chuyển hướng toàn bộ các trang web nội bộ sang trang /dang-nhap
    const loginUrl = new URL("/dang-nhap", request.url);
    if (pathname !== "/" && pathname !== "") {
      loginUrl.searchParams.set("redirect", pathname + search);
    }
    return NextResponse.redirect(loginUrl);
  }

  // 5. Nếu ĐÃ đăng nhập mà truy cập trang đăng nhập -> Chuyển về trang được yêu cầu hoặc trang chủ
  if (isLoginPage) {
    const redirectUrl = request.nextUrl.searchParams.get("redirect") || "/";
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  }

  // 6. Kiểm tra phân quyền chi tiết cho khu vực quản trị cao cấp /admin (Bao gồm /admin/qr-kiosk phát mã QR chấm công - nhân viên không được truy cập)
  const isAdminOrSuperAdmin =
    currentUser?.role === "SUPER_ADMIN" ||
    currentUser?.role === "ADMIN" ||
    currentUser?.role === "admin";
  if (pathname.startsWith("/admin")) {
    if (!isAdminOrSuperAdmin) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // 7. Bảo vệ bảng lương hàng loạt: Chỉ Quản trị viên (Admin/SuperAdmin) hoặc Kế toán mới có quyền truy cập
  const canAccessPayroll =
    isAdminOrSuperAdmin || currentUser?.role === "ACCOUNTANT";
  if (pathname.startsWith("/bang-luong-hang-loat")) {
    if (!canAccessPayroll) {
      return NextResponse.redirect(new URL("/cham-cong?tab=du-lieu-vao-ra", request.url));
    }
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    /*
     * Áp dụng bảo vệ toàn bộ website nội bộ ngoại trừ các file tĩnh
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.json).*)",
  ],
};
