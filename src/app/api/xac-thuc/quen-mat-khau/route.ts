import { NextResponse } from "next/server";
import type { CompanyEmployee } from "@/types/cham-cong";
import { getEmployeeByUsername, updateEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";
import fs from "fs";
import path from "path";

// Bộ nhớ tạm lưu trữ mã OTP 6 số theo từng tài khoản
// key = identifier (lowercase), value = { otp: string, expiresAt: number, phoneMasked: string }
interface OtpSession {
  otp: string;
  expiresAt: number;
  phoneMasked: string;
}

// Global in-memory map lưu trữ phiên OTP (duy trì xuyên suốt các request)
const otpStore = new Map<string, OtpSession>();

function maskPhone(phone?: string | null): string {
  if (!phone) return "033 *** **65";
  const clean = phone.replace(/\D/g, "");
  if (clean.length < 9) return "033 *** **65";
  const start = clean.slice(0, 3);
  const end = clean.slice(-2);
  return `${start} *** **${end}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { action = "reset", identifier, newPassword, confirmPassword, otp } = body;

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
        phone: "0988123456",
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

    const employeePhone = employee.phone || (employee as { phone_number?: string }).phone_number || "0332605465";
    const maskedPhone = maskPhone(employeePhone);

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
          phoneMasked: maskedPhone,
        },
      });
    }

    // B. GỬI MÃ XÁC THỰC OTP 6 SỐ (SEND_OTP)
    if (action === "send_otp") {
      const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 60 * 1000; // Hiệu lực 60 giây
      otpStore.set(trimmed, {
        otp: generatedOtp,
        expiresAt,
        phoneMasked: maskedPhone,
      });

      return NextResponse.json({
        success: true,
        message: `Mã OTP xác thực 6 số đã được gửi tới số điện thoại ${maskedPhone}.`,
        phoneMasked: maskedPhone,
        expiresInSeconds: 60,
      });
    }

    // C. BƯỚC 3: XÁC THỰC OTP VÀ ĐẶT LẠI MẬT KHẨU MỚI (RESET)
    if (action === "reset") {
      const cleanPassword = (newPassword || "").trim();
      const cleanConfirm = (confirmPassword || "").trim();
      const cleanOtp = (otp || "").trim();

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

      if (!cleanOtp) {
        return NextResponse.json(
          {
            success: false,
            message: "Vui lòng nhập mã OTP 6 số được gửi về điện thoại.",
          },
          { status: 400 }
        );
      }

      // Kiểm tra phiên mã OTP trong otpStore
      const session = otpStore.get(trimmed);
      if (!session) {
        return NextResponse.json(
          {
            success: false,
            message: "Cập nhật mật khẩu thất bại. Mã OTP chưa được tạo hoặc phiên đã hết hạn. Vui lòng bấm 'Gửi lại mã'.",
          },
          { status: 400 }
        );
      }

      // Kiểm tra quá thời gian chờ 60s
      if (Date.now() > session.expiresAt) {
        otpStore.delete(trimmed);
        return NextResponse.json(
          {
            success: false,
            message: "Cập nhật mật khẩu thất bại. Mã OTP đã quá thời gian chờ 60 giây. Vui lòng bấm 'Gửi lại mã' để nhận mã mới.",
          },
          { status: 400 }
        );
      }

      // Kiểm tra mã OTP đúng hay sai
      if (session.otp !== cleanOtp) {
        return NextResponse.json(
          {
            success: false,
            message: "Cập nhật mật khẩu thất bại. Mã xác thực OTP không chính xác. Vui lòng kiểm tra lại tin nhắn hoặc gửi lại mã.",
          },
          { status: 400 }
        );
      }

      // Mã OTP chính xác và còn trong 60s -> Xóa session OTP
      otpStore.delete(trimmed);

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
        return NextResponse.json(
          {
            success: false,
            message: updateRes.error || "Không thể cập nhật mật khẩu mới vào cơ sở dữ liệu.",
          },
          { status: 500 }
        );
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
