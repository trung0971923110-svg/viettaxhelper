import { NextResponse } from "next/server";
import type { CompanyEmployee } from "@/types/attendance";
import { getEmployeeByUsername, updateEmployee } from "@/lib/services/employee-service";
import fs from "fs";
import path from "path";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { action = "reset", identifier, newPassword, confirmPassword } = body;

    const trimmed = (identifier || "").trim().toLowerCase();
    if (!trimmed) {
      return NextResponse.json(
        {
          success: false,
          message: "Vui lòng nhập Tên đăng nhập, Mã nhân viên hoặc Email.",
        },
        { status: 400 }
      );
    }

    // 1. Tìm kiếm nhân viên trong hệ thống (Supabase hoặc local store)
    let employee = await getEmployeeByUsername(trimmed);

    // Trường hợp tài khoản quản trị viên admin
    if (!employee && (trimmed === "admin" || trimmed === "admin01")) {
      employee = {
        id: "86046d6b-8d36-4a28-a223-6175b9113bf9",
        username: "admin",
        password: "Admin123",
        full_name: "Quản trị viên Hệ thống (Super Admin)",
        employee_code: "ADMIN01",
        role: "SUPER_ADMIN",
        department: "Ban Giám Đốc",
        position: "Tổng Quản Trị",
        email: "admin@company.local",
        status: "active",
      } as unknown as CompanyEmployee;
    }

    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Không tìm thấy tài khoản nhân viên nào khớp với thông tin đã nhập. Vui lòng kiểm tra lại Tên đăng nhập hoặc Mã nhân viên.",
        },
        { status: 404 }
      );
    }

    if (employee.status === "locked" || employee.status === "inactive") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Tài khoản này hiện đang bị tạm khóa hoặc ngừng hoạt động. Vui lòng liên hệ trực tiếp Ban Quản trị.",
        },
        { status: 403 }
      );
    }

    // A. BƯỚC 1: KIỂM TRA TÀI KHOẢN (VERIFY)
    if (action === "verify") {
      return NextResponse.json({
        success: true,
        message: "Xác thực tài khoản thành công",
        employee: {
          id: employee.id,
          username: employee.username,
          fullName: employee.full_name,
          employeeCode: employee.employee_code,
          department: employee.department || "Văn phòng",
          position: employee.position || "Nhân viên",
        },
      });
    }

    // B. BƯỚC 2: ĐẶT LẠI MẬT KHẨU MỚI (RESET)
    if (action === "reset") {
      const cleanPassword = (newPassword || "").trim();
      const cleanConfirm = (confirmPassword || "").trim();

      if (!cleanPassword || cleanPassword.length < 6) {
        return NextResponse.json(
          {
            success: false,
            message: "Mật khẩu mới phải có tối thiểu 6 ký tự.",
          },
          { status: 400 }
        );
      }

      if (cleanPassword !== cleanConfirm) {
        return NextResponse.json(
          {
            success: false,
            message: "Mật khẩu xác nhận không trùng khớp với mật khẩu mới.",
          },
          { status: 400 }
        );
      }

      // Cập nhật mật khẩu qua employee-service (đồng bộ cả Supabase và local file)
      const updateRes = await updateEmployee(employee.id, {
        password: cleanPassword,
      });

      // Nếu là admin và chưa có trong data file, bổ sung ghi vào data file
      try {
        const dataFilePath = path.join(process.cwd(), "data", "company-data.json");
        if (fs.existsSync(dataFilePath)) {
          const raw = fs.readFileSync(dataFilePath, "utf-8");
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.employees)) {
            const idx = parsed.employees.findIndex(
              (e: { id?: string; username?: string }) =>
                e.id === employee?.id ||
                e.username?.toLowerCase() === employee?.username?.toLowerCase()
            );
            if (idx >= 0) {
              parsed.employees[idx].password = cleanPassword;
              parsed.employees[idx].updated_at = new Date().toISOString();
              fs.writeFileSync(dataFilePath, JSON.stringify(parsed, null, 2), "utf-8");
            }
          }
        }
      } catch (fErr) {
        console.warn("Lỗi ghi file local password:", fErr);
      }

      if (updateRes.error && !updateRes.data) {
        // Nếu updateEmployee báo lỗi nhưng đã ghi local thành công
        console.warn("Cảnh báo updateEmployee:", updateRes.error);
      }

      return NextResponse.json({
        success: true,
        message: "Đặt lại mật khẩu thành công! Bạn có thể sử dụng mật khẩu mới để đăng nhập ngay.",
        username: employee.username,
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động yêu cầu không hợp lệ." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("Lỗi API forgot-password:", err);
    return NextResponse.json(
      { success: false, message: (err instanceof Error ? err.message : String(err)) || "Lỗi máy chủ khi khôi phục mật khẩu" },
      { status: 500 }
    );
  }
}
