import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { UserRole } from "@/types/cham-cong";
import { supabase, isSupabaseConfigured } from "@/lib/ket-noi-supabase";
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
        // A. Thử xác thực với Supabase Auth
        if (isSupabaseConfigured) {
          try {
            const { data: { user: sbUser }, error } = await supabase.auth.getUser(token);
            if (!error && sbUser) {
              // Truy vấn bảng public.users để lấy role và thông tin chi tiết mới nhất
              const { data: profile } = await supabase
                .from("users")
                .select("id, email, username, full_name, role, department, position, status")
                .eq("id", sbUser.id)
                .maybeSingle();

              const resolvedRole = normalizeRole(profile?.role || sbUser.user_metadata?.role);
              const fullName = profile?.full_name || sbUser.user_metadata?.full_name || sbUser.email || "";

              return {
                id: sbUser.id,
                email: sbUser.email || profile?.email || "",
                username: profile?.username || sbUser.user_metadata?.username || sbUser.email?.split("@")[0] || "",
                full_name: fullName,
                name: fullName,
                role: resolvedRole,
                department: profile?.department || "",
                position: profile?.position || "",
                status: profile?.status || "active",
              };
            }
          } catch (e) {
            console.warn("[Auth] Lỗi giải mã Bearer token qua Supabase:", e);
          }
        }

        // B. Thử giải mã Token Base64 dự phòng (nếu truyền session token dạng base64)
        try {
          const decoded = Buffer.from(token, "base64").toString("utf-8");
          const parsed = JSON.parse(decoded);
          if (parsed && (parsed.id || parsed.username)) {
            const resolvedRole = normalizeRole(parsed.role);
            return {
              ...parsed,
              role: resolvedRole,
              name: parsed.full_name || parsed.name || parsed.username,
            };
          }
        } catch {
          // Token không phải định dạng JSON base64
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
        let liveRole = user.role;

        // Truy vấn dữ liệu mới nhất từ Supabase (nếu có kết nối) để cập nhật kịp thời khi Admin vừa đổi quyền
        if (isSupabaseConfigured) {
          try {
            // Tra cứu bảng company_employees trước
            const query = user.id && user.id.length > 20
              ? supabase.from("company_employees").select("role, status").eq("id", user.id).maybeSingle()
              : supabase.from("company_employees").select("role, status").eq("username", user.username).maybeSingle();

            const { data: emp } = await query;
            if (emp) {
              if (emp.status === "locked" || emp.status === "inactive") {
                return null;
              }
              liveRole = emp.role;
            } else if (user.id) {
              // Tra cứu bảng public.users
              const { data: u } = await supabase.from("users").select("role, status").eq("id", user.id).maybeSingle();
              if (u) {
                if (u.status === "locked" || u.status === "inactive") {
                  return null;
                }
                liveRole = u.role;
              }
            }
          } catch {
            // Sử dụng role đã lưu trong session nếu truy vấn DB gặp sự cố
          }
        }

        const normalized = normalizeRole(liveRole);
        return {
          ...user,
          id: user.id || user.username || "unknown",
          role: normalized,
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
