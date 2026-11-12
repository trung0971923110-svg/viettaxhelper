import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { UserRole } from "@/types/cham-cong";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";

/**
 * Thông tin người dùng đã được xác thực từ JWT hoặc Session
 */
export interface AuthenticatedUser {
  id: string;
  username?: string;
  email?: string | null;
  full_name?: string | null;
  name?: string;
  role: UserRole;
  employee_code?: string | null;
  department?: string | null;
  position?: string | null;
  permissions?: string[];
  status?: string;
  [key: string]: unknown;
}

/**
 * Kết quả thẩm định quyền hạn
 */
export interface AuthValidationResult {
  authorized: boolean;
  status: 200 | 401 | 403;
  user?: AuthenticatedUser;
  error?: string;
  message?: string;
  response?: NextResponse;
}

/**
 * Chuẩn hóa chuỗi Role về enum UserRole chính xác:
 * SUPER_ADMIN | ACCOUNTANT | DEPARTMENT_HEAD | EMPLOYEE
 */
export function normalizeRole(role?: string | null): UserRole {
  if (!role) return "EMPLOYEE";
  const r = String(role).trim().toUpperCase();
  if (r === "SUPER_ADMIN" || r === "ADMIN") return "SUPER_ADMIN";
  if (r === "ACCOUNTANT" || r === "KE_TOAN") return "ACCOUNTANT";
  if (r === "DEPARTMENT_HEAD" || r === "MANAGER" || r === "TRUONG_PHONG") return "DEPARTMENT_HEAD";
  return "EMPLOYEE";
}

async function resolveLiveEmployeeRoleAndStatus(
  id: string | undefined,
  username: string | undefined,
  fallbackRole?: string | null
): Promise<{ active: boolean; role: UserRole }> {
  let liveRole = fallbackRole;
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id || "");
    req.input("username", sql.NVarChar(100), username || "");
    const result = await req.query(`
      SELECT TOP 1 role, status FROM nhan_vien WHERE id = @id OR username = @username
    `);
    const emp = result.recordset[0];
    if (emp) {
      if (emp.status === "locked" || emp.status === "inactive") {
        return { active: false, role: "EMPLOYEE" };
      }
      liveRole = emp.role;
    }
  } catch {
    // Giữ quyền đã ký trong token nếu truy vấn DB tạm gián đoạn
  }
  return { active: true, role: normalizeRole(liveRole) };
}

/**
 * Trích xuất người dùng hiện tại từ JWT (Bearer Header) hoặc Cookie Session (company_session)
 */
export async function extractUserFromRequest(
  request?: Request | NextRequest
): Promise<AuthenticatedUser | null> {
  // 1. Kiểm tra JWT trong Header Authorization (Bearer <token>)
  if (request) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const verified = decodeSessionCookie(token);
        if (verified && (verified.id || verified.username)) {
          const live = await resolveLiveEmployeeRoleAndStatus(verified.id, verified.username, verified.role);
          if (!live.active) {
            return null;
          }
          return {
            ...(verified as Record<string, unknown>),
            id: String(verified.id || verified.username || ""),
            username: verified.username,
            role: live.role,
            name: verified.full_name || verified.name || verified.username,
          };
        }
      }
    }
  }

  // 2. Kiểm tra Cookie Session (company_session)
  let sessionCookieValue: string | undefined;

  // Lấy từ NextRequest cookies nếu có
  if (request && "cookies" in request && typeof (request as NextRequest).cookies?.get === "function") {
    sessionCookieValue = (request as NextRequest).cookies.get("company_session")?.value;
  }

  // Lấy từ Cookie Header nếu request là Web Request chuẩn
  if (!sessionCookieValue && request) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(/company_session=([^;]+)/);
      if (match) {
        sessionCookieValue = decodeURIComponent(match[1]);
      }
    }
  }

  // Lấy từ next/headers cookies()
  if (!sessionCookieValue) {
    try {
      const cookieStore = await cookies();
      sessionCookieValue = cookieStore.get("company_session")?.value;
    } catch {
      // Bỏ qua lỗi context bên ngoài route
    }
  }

  if (sessionCookieValue) {
    try {
      const user = decodeSessionCookie(sessionCookieValue);
      if (user && (user.id || user.username)) {
        const live = await resolveLiveEmployeeRoleAndStatus(user.id, user.username, user.role);
        if (!live.active) {
          return null;
        }
        return {
          ...user,
          id: user.id || user.username || "unknown",
          role: live.role,
          name: (user.full_name as string) || (user.name as string) || (user.username as string) || "Người dùng",
        };
      }
    } catch (e) {
      console.warn("[Auth] Lỗi giải mã company_session cookie:", e);
    }
  }

  return null;
}

/**
 * Hàm kiểm tra thẩm quyền theo danh sách roles được phép:
 * - Nếu chưa đăng nhập: trả về 401 Unauthorized
 * - Nếu là SUPER_ADMIN: Cho phép truy cập tất cả (bypass)
 * - Nếu role không nằm trong allowedRoles: trả về 403 Forbidden
 */
export async function verifyAuthorization(
  request: Request | NextRequest,
  ...allowedRoles: (UserRole | string)[]
): Promise<AuthValidationResult> {
  const user = await extractUserFromRequest(request);

  // 1. Chưa đăng nhập -> 401 Unauthorized
  if (!user) {
    return {
      authorized: false,
      status: 401,
      error: "Unauthorized",
      message: "Chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.",
      response: NextResponse.json(
        {
          success: false,
          error: "Unauthorized",
          message: "Chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.",
        },
        { status: 401 }
      ),
    };
  }

  const userRole = normalizeRole(user.role);

  // 2. Role là SUPER_ADMIN: Cho phép truy cập tất cả (bypass)
  if (userRole === "SUPER_ADMIN") {
    return {
      authorized: true,
      status: 200,
      user: { ...user, role: "SUPER_ADMIN" },
    };
  }

  // 3. Nếu không chỉ định allowedRoles cụ thể -> Mọi tài khoản đã đăng nhập đều hợp lệ
  if (!allowedRoles || allowedRoles.length === 0) {
    return {
      authorized: true,
      status: 200,
      user,
    };
  }

  // 4. Kiểm tra role có nằm trong danh sách được phép không
  const normalizedAllowed = allowedRoles.map((r) => normalizeRole(r));
  if (!normalizedAllowed.includes(userRole)) {
    return {
      authorized: false,
      status: 403,
      error: "Forbidden",
      message: `Bạn không có quyền thực hiện thao tác này. Quyền yêu cầu: [${normalizedAllowed.join(", ")}], quyền hiện tại của bạn: [${userRole}].`,
      response: NextResponse.json(
        {
          success: false,
          error: "Forbidden",
          message: `Bạn không có quyền thực hiện thao tác này. Quyền yêu cầu: [${normalizedAllowed.join(", ")}], quyền hiện tại của bạn: [${userRole}].`,
        },
        { status: 403 }
      ),
    };
  }

  // 5. Thẩm định thành công
  return {
    authorized: true,
    status: 200,
    user,
  };
}

/**
 * Middleware Higher-Order Function `authorizeRoles(...allowedRoles)`
 * Áp dụng trực tiếp vào các Route Handler của Next.js:
 *
 * ```ts
 * export const GET = authorizeRoles("SUPER_ADMIN")(async (request, context, user) => {
 *   return NextResponse.json({ data: "Secret" });
 * });
 * ```
 */
export function authorizeRoles(...allowedRoles: (UserRole | string)[]) {
  return function <TContext = Record<string, unknown>>(
    handler: (
      request: Request | NextRequest,
      context: TContext,
      user: AuthenticatedUser
    ) => Promise<Response | NextResponse> | Response | NextResponse
  ) {
    return async function (request: Request | NextRequest, context: TContext) {
      const result = await verifyAuthorization(request, ...allowedRoles);
      if (!result.authorized) {
        return result.response!;
      }
      return handler(request, context, result.user!);
    };
  };
}
