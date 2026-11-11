import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import { getUserProfile, updateUserProfile } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { decodeSessionCookie, encodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";

/**
 * GET /api/user/profile
 * Lấy thông tin cá nhân, tài khoản ngân hàng và cài đặt nhận thông báo của chính người dùng đang đăng nhập
 */
export async function GET(request: Request) {
  try {
    // 1. Xác thực danh tính người dùng từ Bearer Token hoặc Cookie Session
    const authUser = await extractUserFromRequest(request);

    if (!authUser || (!authUser.id && !authUser.username)) {
      return NextResponse.json(
        {
          success: false,
          message: "Chưa đăng nhập. Vui lòng đăng nhập để xem thông tin cá nhân.",
        },
        { status: 401 }
      );
    }

    // 2. Lấy thông tin cá nhân chi tiết của người dùng
    const profile = await getUserProfile(authUser.id || authUser.username || "");

    if (!profile) {
      // Fallback trả về thông tin tối thiểu từ session nếu chưa có bản ghi đầy đủ
      return NextResponse.json({
        success: true,
        profile: {
          id: authUser.id || "",
          username: authUser.username || "",
          email: authUser.email || "",
          full_name: authUser.full_name || authUser.name || authUser.username || "",
          role: authUser.role || "EMPLOYEE",
          department: authUser.department || "",
          position: authUser.position || "",
          phoneNumber: authUser.phone || null,
          idCard: null,
          id_card: null,
          birthDate: null,
          birth_date: null,
          address: null,
          bankName: null,
          bankAccountNumber: null,
          bankAccountName: null,
          emailNotifications: true,
          smsNotifications: false,
          phone_number: authUser.phone || null,
          bank_name: null,
          bank_account_number: null,
          bank_account_name: null,
          email_notifications: true,
          sms_notifications: false,
        },
      });
    }

    return NextResponse.json({
      success: true,
      profile,
    });
  } catch (error: unknown) {
    console.error("[Profile API] Lỗi GET profile:", error);
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? (error instanceof Error ? error.message : String(error)) : undefined) || "Lỗi máy chủ khi lấy thông tin cá nhân",
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/user/profile
 * Cho phép người dùng thêm, sửa, xóa/làm trống số điện thoại, thông tin ngân hàng và bật/tắt nhận thông báo
 * BẢO MẬT: Chỉ cho phép tự sửa thông tin của chính mình dựa vào token/session, không cho sửa của người khác
 */
export async function PUT(request: Request) {
  try {
    // 1. Xác thực danh tính người dùng từ Bearer Token hoặc Cookie Session
    const authUser = await extractUserFromRequest(request);

    if (!authUser || (!authUser.id && !authUser.username)) {
      return NextResponse.json(
        {
          success: false,
          message: "Chưa đăng nhập. Vui lòng đăng nhập để cập nhật thông tin cá nhân.",
        },
        { status: 401 }
      );
    }

    // 2. Đọc payload dữ liệu cập nhật
    const body = await request.json();

    // 3. KIỂM TRA BẢO MẬT: Không cho phép sửa đổi ID của tài khoản khác
    if (body.id && body.id !== authUser.id && body.id !== authUser.username) {
      return NextResponse.json(
        {
          success: false,
          message: "Vi phạm bảo mật: Bạn chỉ có quyền cập nhật thông tin của chính mình.",
        },
        { status: 403 }
      );
    }

    if (body.userId && body.userId !== authUser.id && body.userId !== authUser.username) {
      return NextResponse.json(
        {
          success: false,
          message: "Vi phạm bảo mật: Bạn chỉ có quyền cập nhật thông tin của chính mình.",
        },
        { status: 403 }
      );
    }

    // 4. Tiến hành cập nhật thông tin cho chính tài khoản đang đăng nhập
    const targetIdentifier = authUser.id || authUser.username || "";
    const result = await updateUserProfile(targetIdentifier, {
      phoneNumber: body.phoneNumber !== undefined ? body.phoneNumber : body.phone_number,
      phone_number: body.phone_number !== undefined ? body.phone_number : body.phoneNumber,
      bankName: body.bankName !== undefined ? body.bankName : body.bank_name,
      bank_name: body.bank_name !== undefined ? body.bank_name : body.bankName,
      bankAccountNumber: body.bankAccountNumber !== undefined ? body.bankAccountNumber : body.bank_account_number,
      bank_account_number: body.bank_account_number !== undefined ? body.bank_account_number : body.bankAccountNumber,
      bankAccountName: body.bankAccountName !== undefined ? body.bankAccountName : body.bank_account_name,
      bank_account_name: body.bank_account_name !== undefined ? body.bank_account_name : body.bankAccountName,
      emailNotifications: body.emailNotifications !== undefined ? body.emailNotifications : body.email_notifications,
      email_notifications: body.email_notifications !== undefined ? body.email_notifications : body.emailNotifications,
      smsNotifications: body.smsNotifications !== undefined ? body.smsNotifications : body.sms_notifications,
      sms_notifications: body.sms_notifications !== undefined ? body.sms_notifications : body.smsNotifications,
      oldPassword: body.oldPassword !== undefined ? body.oldPassword : body.old_password,
      old_password: body.old_password !== undefined ? body.old_password : body.oldPassword,
      password: body.password !== undefined ? body.password : undefined,
      fullName: body.fullName !== undefined ? body.fullName : body.full_name,
      full_name: body.full_name !== undefined ? body.full_name : body.fullName,
      email: body.email !== undefined ? body.email : undefined,
      birthDate: body.birthDate !== undefined ? body.birthDate : body.birth_date,
      birth_date: body.birth_date !== undefined ? body.birth_date : body.birthDate,
      address: body.address !== undefined ? body.address : undefined,
      idCard: body.idCard !== undefined ? body.idCard : body.id_card,
      id_card: body.id_card !== undefined ? body.id_card : body.idCard,
    });

    if (result.error || !result.data) {
      return NextResponse.json(
        {
          success: false,
          message: result.error || "Không thể cập nhật hồ sơ cá nhân",
        },
        { status: 400 }
      );
    }

    // 5. Chuẩn bị response và đồng bộ Cookie Session nếu có
    const response = NextResponse.json({
      success: true,
      message: "Cập nhật thông tin cá nhân và cài đặt thông báo thành công!",
      profile: result.data,
    });

    try {
      const cookieStore = await cookies();
      const currentSession = cookieStore.get("company_session");
      if (currentSession && currentSession.value) {
        const sessionObj = decodeSessionCookie(currentSession.value);
        if (sessionObj) {
          const updatedSession = {
            ...sessionObj,
            phone: result.data.phoneNumber || sessionObj.phone,
            phoneNumber: result.data.phoneNumber || sessionObj.phoneNumber,
            email: result.data.email || sessionObj.email,
            full_name: result.data.full_name || sessionObj.full_name,
          };
          const encoded = encodeSessionCookie(updatedSession);
          response.cookies.set("company_session", encoded, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 30,
          });
        }
      }
    } catch {
      // Bỏ qua lỗi cập nhật cookie phụ trợ
    }

    return response;
  } catch (error: unknown) {
    console.error("[Profile API] Lỗi PUT profile:", error);
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? (error instanceof Error ? error.message : String(error)) : undefined) || "Lỗi máy chủ khi cập nhật thông tin cá nhân",
      },
      { status: 500 }
    );
  }
}
