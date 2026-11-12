import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

/**
 * Interface thông số gửi email thông báo chi trả lương / tạm ứng
 */
export interface PaymentEmailParams {
  recipientEmail: string;
  recipientName: string;
  type: "SALARY" | "ADVANCE"; // "Lương tháng" | "Tạm ứng lương (EWA)"
  amount: number;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  transactionCode?: string;
  period?: string; // Ví dụ: "Kỳ lương Tháng 09/2026"
  reviewerName?: string;
  disbursedAt?: string;
  reason?: string;
  emailNotificationsEnabled?: boolean;
}

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  transactionCode: string;
  skipped?: boolean;
  reason?: string;
  previewUrl?: string | null;
  timestamp: string;
}

/**
 * Định dạng tiền tệ VND: 3000000 -> "3.000.000 ₫"
 */
export function formatCurrencyVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Kiểm tra địa chỉ Email hợp lệ
 */
export function isValidEmail(email?: string | null): boolean {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  if (trimmed.length < 5) return false;
  // Regex kiểm tra email chuẩn
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(trimmed);
}

/**
 * Sinh mã giao dịch đối soát chuẩn hệ thống:
 * Cấu trúc chuẩn: EWA-YYYYMMDD-MÃNV (ví dụ: EWA-20261004-NV004)
 */
export function generateTransactionCode(
  prefix: "EWA" | "SAL" | "PAYROLL" = "EWA",
  employeeCode?: string,
  date?: Date | string
): string {
  const d = date ? new Date(date) : new Date();
  const vnDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  const dateStr = vnDate.replace(/-/g, "");
  const emp = (employeeCode || "NV").trim().toUpperCase();
  return `${prefix}-${dateStr}-${emp}`;
}

/**
 * Khởi tạo Nodemailer Transporter
 * Hỗ trợ linh hoạt:
 * 1. Nếu cấu hình SMTP_USER và SMTP_PASS trong biến môi trường -> Gửi SMTP thực (Gmail, SES, SendGrid...)
 * 2. Nếu chưa cấu hình -> Sử dụng JSON Stream Transporter để ghi log đẹp mắt phục vụ kiểm thử và phát triển
 */
let cachedTransporter: Transporter | null = null;

function getEmailTransporter(): Transporter {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (user && pass) {
    // Transporter SMTP thực tế
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === "production",
      },
    });
  } else {
    // Fallback Mock/Stream Transporter cho môi trường phát triển & kiểm thử
    cachedTransporter = nodemailer.createTransport({
      streamTransport: true,
      newline: "windows",
      buffer: true,
    });
  }

  return cachedTransporter;
}

/**
 * Tạo nội dung HTML thông báo chi trả lương / tạm ứng chuẩn doanh nghiệp
 */
export function buildPaymentNotificationHtml(params: {
  recipientName: string;
  titleHeadline: string;
  typeLabel: string;
  amountFormatted: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  transactionCode: string;
  period: string;
  reviewerName: string;
  disbursedAt: string;
  reason?: string;
}): string {
  const {
    recipientName,
    titleHeadline,
    typeLabel,
    amountFormatted,
    bankName,
    bankAccountNumber,
    bankAccountName,
    transactionCode,
    period,
    reviewerName,
    disbursedAt,
    reason,
  } = params;

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${titleHeadline}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      line-height: 1.6;
    }
    .wrapper {
      width: 100%;
      background-color: #f1f5f9;
      padding: 30px 15px;
      box-sizing: border-box;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
      border: 1px solid #e2e8f0;
    }
    .header {
      background: linear-gradient(135deg, #059669 0%, #0d9488 50%, #0284c7 100%);
      padding: 32px 24px;
      text-align: center;
      color: #ffffff;
    }
    .brand {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.5px;
      margin-bottom: 6px;
    }
    .badge {
      display: inline-block;
      background: rgba(255, 255, 255, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.4);
      padding: 4px 14px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .content {
      padding: 32px 24px;
    }
    .greeting {
      font-size: 16px;
      font-weight: 600;
      color: #0f172a;
      margin-bottom: 8px;
    }
    .headline-box {
      background-color: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 14px;
      padding: 16px 20px;
      margin: 20px 0;
      text-align: center;
    }
    .headline-text {
      font-size: 15px;
      font-weight: 700;
      color: #065f46;
      margin: 0;
      line-height: 1.5;
    }
    .amount-card {
      background: #f8fafc;
      border: 2px dashed #cbd5e1;
      border-radius: 16px;
      padding: 24px 20px;
      text-align: center;
      margin: 24px 0;
    }
    .amount-label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #64748b;
      margin-bottom: 6px;
    }
    .amount-value {
      font-size: 32px;
      font-weight: 900;
      color: #059669;
      margin: 0;
      font-family: "Courier New", Courier, monospace;
      letter-spacing: -0.5px;
    }
    .details-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
    }
    .details-table tr:nth-child(even) {
      background-color: #f8fafc;
    }
    .details-table td {
      padding: 12px 16px;
      font-size: 13px;
      border-bottom: 1px solid #f1f5f9;
    }
    .details-table td.label {
      color: #64748b;
      font-weight: 600;
      width: 40%;
    }
    .details-table td.value {
      color: #0f172a;
      font-weight: 700;
      text-align: right;
    }
    .txn-code {
      font-family: "Courier New", Courier, monospace;
      background: #e0f2fe;
      color: #0369a1;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 12px;
      display: inline-block;
    }
    .security-note {
      background-color: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 12px;
      padding: 14px 18px;
      margin-top: 24px;
      font-size: 12px;
      color: #92400e;
      line-height: 1.5;
    }
    .footer {
      background-color: #f8fafc;
      padding: 24px;
      text-align: center;
      border-top: 1px solid #e2e8f0;
      font-size: 11px;
      color: #94a3b8;
      line-height: 1.6;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <!-- Header -->
      <div class="header">
        <div class="brand">VietTax<span style="color: #6ee7b7;">Helper</span> 2026</div>
        <div class="badge">Hệ thống Quản trị Lương & Thuế Doanh nghiệp</div>
      </div>

      <!-- Main Content -->
      <div class="content">
        <div class="greeting">Xin chào <strong>${recipientName}</strong>,</div>
        <p style="margin: 6px 0 16px 0; color: #475569; font-size: 14px;">
          Bộ phận Kế toán - Tài chính xin thông báo lệnh giải ngân thanh toán đã được hoàn tất thành công.
        </p>

        <!-- Headline Box -->
        <div class="headline-box">
          <p class="headline-text">
            ✓ ${titleHeadline}
          </p>
        </div>

        <!-- Amount Box -->
        <div class="amount-card">
          <div class="amount-label">Số tiền thực nhận</div>
          <div class="amount-value">+${amountFormatted}</div>
          <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
            Đã thanh toán qua liên ngân hàng NAPAS 247
          </div>
        </div>

        <!-- Chi tiết giao dịch đối soát -->
        <h4 style="margin: 20px 0 10px 0; font-size: 14px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px;">
          Chi tiết giao dịch đối soát
        </h4>

        <table class="details-table">
          <tr>
            <td class="label">Mã giao dịch đối soát</td>
            <td class="value"><span class="txn-code">${transactionCode}</span></td>
          </tr>
          <tr>
            <td class="label">Loại giao dịch</td>
            <td class="value">${typeLabel}</td>
          </tr>
          <tr>
            <td class="label">Kỳ tính lương/công</td>
            <td class="value">${period}</td>
          </tr>
          <tr>
            <td class="label">Ngân hàng thụ hưởng</td>
            <td class="value">${bankName}</td>
          </tr>
          <tr>
            <td class="label">Số tài khoản thụ hưởng</td>
            <td class="value" style="font-family: monospace; letter-spacing: 1px;">${bankAccountNumber}</td>
          </tr>
          <tr>
            <td class="label">Tên chủ tài khoản</td>
            <td class="value">${bankAccountName}</td>
          </tr>
          <tr>
            <td class="label">Người duyệt lệnh</td>
            <td class="value">${reviewerName}</td>
          </tr>
          <tr>
            <td class="label">Thời gian hạch toán</td>
            <td class="value">${disbursedAt}</td>
          </tr>
          ${
            reason
              ? `<tr>
                  <td class="label">Nội dung / Ghi chú</td>
                  <td class="value" style="font-weight: 500; font-style: italic;">${reason}</td>
                </tr>`
              : ""
          }
        </table>

        <!-- Security Note -->
        <div class="security-note">
          <strong>Lưu ý đối soát:</strong> Khoản tiền đã được chuyển trực tiếp vào tài khoản ngân hàng liên kết của bạn. Nếu có bất kỳ thắc mắc hoặc sai lệch về số liệu, vui lòng giữ lại mã giao dịch <strong>${transactionCode}</strong> và liên hệ phòng Kế toán để được hỗ trợ kiểm tra.
        </div>
      </div>

      <!-- Footer -->
      <div class="footer">
        <p style="margin: 0 0 6px 0;">
          Email này được gửi tự động dựa trên cài đặt nhận thông báo của bạn trên hệ thống VietTaxHelper.
        </p>
        <p style="margin: 0;">
          Bạn có thể thay đổi tùy chọn thông báo bất kỳ lúc nào tại mục <strong>Cài đặt tài khoản</strong>.
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Service chính: Gửi email thông báo chuyển tiền lương hoặc giải ngân tạm ứng (EWA)
 *
 * Kiểm tra các điều kiện an toàn:
 * 1. Kiểm tra nếu nhân viên có emailNotifications === false -> Bỏ qua và ghi log
 * 2. Kiểm tra nếu nhân viên chưa có email hoặc email không đúng định dạng -> Bỏ qua và ghi log
 * 3. Tạo mã giao dịch đối soát duy nhất (nếu chưa có)
 * 4. Tạo mẫu email HTML chuẩn và gửi qua Nodemailer
 */
export async function sendPaymentDisbursementEmail(
  params: PaymentEmailParams
): Promise<EmailSendResult> {
  const timestamp = new Date().toISOString();
  const txnCode =
    params.transactionCode ||
    generateTransactionCode(params.type === "ADVANCE" ? "EWA" : "SAL");

  // 1. KIỂM TRA ĐIỀU KIỆN 1: Tùy chọn bật/tắt nhận thông báo qua email (emailNotifications)
  if (params.emailNotificationsEnabled === false) {
    console.info(
      `[EmailService] Nhân viên "${params.recipientName}" (${params.recipientEmail}) đã TẮT nhận thông báo qua email (emailNotifications === false). Bỏ qua gửi email.`
    );
    return {
      success: true,
      skipped: true,
      transactionCode: txnCode,
      reason: "USER_DISABLED_EMAIL_NOTIFICATIONS",
      timestamp,
    };
  }

  // 2. KIỂM TRA ĐIỀU KIỆN 2: Địa chỉ email hợp lệ
  const cleanEmail = (params.recipientEmail || "").trim();
  if (!isValidEmail(cleanEmail)) {
    console.warn(
      `[EmailService] Địa chỉ email của nhân viên "${params.recipientName}" không hợp lệ hoặc để trống: "${cleanEmail}". Bỏ qua gửi email.`
    );
    return {
      success: false,
      skipped: true,
      transactionCode: txnCode,
      reason: "INVALID_RECIPIENT_EMAIL",
      timestamp,
    };
  }

  // 3. Chuẩn bị dữ liệu hiển thị email
  const typeLabel =
    params.type === "ADVANCE" ? "Tạm ứng tiền lương an toàn (EWA)" : "Lương thực lĩnh (Net)";
  const typeTitle = params.type === "ADVANCE" ? "Tạm ứng" : "Lương";

  const bankName = params.bankName || "Tài khoản ngân hàng liên kết";
  const bankAccountNumber = params.bankAccountNumber || "Theo hồ sơ nhận lương";
  const bankAccountName =
    params.bankAccountName || params.recipientName.toUpperCase();

  // Tiêu đề email chuẩn theo yêu cầu:
  // "Lương/Tạm ứng của bạn đã được chuyển thành công vào STK [Số TK] - [Tên Ngân Hàng]"
  const titleHeadline = `${typeTitle} của bạn đã được chuyển thành công vào STK ${bankAccountNumber} - ${bankName}`;
  const subject = `[VietTaxHelper] ${titleHeadline}`;

  const amountFormatted = formatCurrencyVND(params.amount);
  const now = new Date();
  const disbursedAt =
    params.disbursedAt ||
    `${now.toLocaleDateString("vi-VN")} ${now.toLocaleTimeString("vi-VN")}`;
  const period = params.period || `Tháng ${(now.getMonth() + 1).toString().padStart(2, "0")}/${now.getFullYear()}`;
  const reviewerName = params.reviewerName || "Bộ phận Kế toán - Tài chính";

  // 4. Tạo nội dung HTML
  const htmlContent = buildPaymentNotificationHtml({
    recipientName: params.recipientName,
    titleHeadline,
    typeLabel,
    amountFormatted,
    bankName,
    bankAccountNumber,
    bankAccountName,
    transactionCode: txnCode,
    period,
    reviewerName,
    disbursedAt,
    reason: params.reason,
  });

  const fromAddress =
    process.env.SMTP_FROM || '"VietTaxHelper Payroll" <no-reply@viettaxhelper.vn>';

  // 5. Thực hiện gửi qua Nodemailer Transporter
  try {
    const transporter = getEmailTransporter();

    const mailOptions = {
      from: fromAddress,
      to: cleanEmail,
      subject,
      html: htmlContent,
      text: `${titleHeadline}\nSố tiền thực nhận: +${amountFormatted}\nMã giao dịch đối soát: ${txnCode}\nThời gian: ${disbursedAt}`,
    };

    const info = await transporter.sendMail(mailOptions);

    console.log(
      `[EmailService] ✓ Đã gửi thành công email thông báo thanh toán tới: ${cleanEmail} | Mã GD: ${txnCode} | Số tiền: ${amountFormatted}`
    );

    // Lấy URL xem trước nếu dùng test account (Ethereal)
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;

    return {
      success: true,
      messageId: info.messageId || `msg-${Date.now()}`,
      transactionCode: txnCode,
      skipped: false,
      previewUrl: previewUrl ? String(previewUrl) : null,
      timestamp,
    };
  } catch (error: unknown) {
    console.error(`[EmailService] ✗ Lỗi khi gửi email qua Nodemailer:`, error);
    return {
      success: false,
      transactionCode: txnCode,
      reason: (error instanceof Error ? error.message : undefined) || "Lỗi máy chủ SMTP",
      timestamp,
    };
  }
}
