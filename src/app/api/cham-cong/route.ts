import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { getAttendanceRecords, checkIn, checkOut } from "@/lib/dich-vu/dich-vu-nhan-vien";

async function getSessionUser(request?: Request) {
  const user = await extractUserFromRequest(request);
  if (user) return user;
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  return decodeSessionCookie(sessionCookie.value);
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let employeeId = searchParams.get("employeeId") || undefined;
    const date = searchParams.get("date") || undefined;
    const month = searchParams.get("month") || undefined;

    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "ADMIN" ||
      roleUpper === "SUPER_ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    // Nếu là tài khoản từ Admin trở xuống, chỉ được xem chấm công của chính mình
    if (!isAdmin) {
      employeeId = user.id;
    }

    let records = await getAttendanceRecords({ employeeId, date, month });
    if (!isAdmin) {
      records = records.filter(
        (r) =>
          r.employee_id === user.id ||
          (user.employee_code && r.employee_code === user.employee_code)
      );
    }
    return NextResponse.json({ records });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi tải dữ liệu chấm công" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, note, employeeId } = body;

    // Kiểm tra tài khoản Quản trị (case-insensitive)
    const roleUpper = String(user.role || "").toUpperCase();
    const isSuperAdminUser =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";
    if (isSuperAdminUser && (!employeeId || employeeId === user.id)) {
      return NextResponse.json(
        { error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng người lao động chấm công." },
        { status: 400 }
      );
    }

    // Nhân viên chỉ được chấm công cho bản thân
    const targetEmployeeId = isSuperAdminUser && employeeId ? employeeId : user.id;

    if (action === "check_in") {
      const result = await checkIn(targetEmployeeId, note);
      if (result.error && !result.data) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, record: result.data, message: result.error || "Chấm công vào thành công!" });
    } else if (action === "check_out") {
      const result = await checkOut(targetEmployeeId, note);
      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, record: result.data, message: "Chấm công ra thành công!" });
    }

    return NextResponse.json({ error: "Hành động không hợp lệ (hỗ trợ check_in hoặc check_out)" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) || "Lỗi xử lý chấm công" }, { status: 500 });
  }
}
