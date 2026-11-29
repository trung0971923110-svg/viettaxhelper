import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { NextResponse } from "next/server";
import { z } from "zod";
import fs from "fs";
import path from "path";

const CompanyInfoSchema = z.object({
  name: z.string().trim().min(1, "Tên doanh nghiệp không được để trống"),
  shortName: z.string().trim().optional(),
  taxCode: z.string().trim().min(10, "Mã số thuế không hợp lệ"),
  taxAuthorityCode: z.string().trim().optional(),
  taxAuthority: z.string().trim().optional(),
  address: z.string().trim().min(1, "Địa chỉ không được để trống"),
  phone: z.string().trim().optional(),
  repTitle: z.string().trim().optional(),
  repName: z.string().trim().min(1, "Người đại diện không được để trống"),
  accountantTitle: z.string().trim().optional(),
  accountantName: z.string().trim().optional(),
  email: z.string().trim().optional(),
  bankAccount: z.string().trim().optional(),
  bankName: z.string().trim().optional(),
  // Thông tin tọa độ GPS & Bán kính hàng rào địa lý (Hỗ trợ bán kính linh hoạt đến 50,000m)
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  radiusMeters: z.number().min(20).max(50000).optional().nullable(),
});

const COMPANY_INFO_FILE = path.join(process.cwd(), "data", "company-info.json");

export async function GET() {
  try {
    if (fs.existsSync(COMPANY_INFO_FILE)) {
      const content = fs.readFileSync(COMPANY_INFO_FILE, "utf-8");
      const parsed = JSON.parse(content);
      return NextResponse.json({ success: true, data: parsed });
    }

    // Trả về mặc định nếu chưa lưu file
    return NextResponse.json({
      success: true,
      data: {
        name: "CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX",
        shortName: "VIETTAX CORP",
        taxCode: "0109988776",
        taxAuthorityCode: "10107",
        taxAuthority: "Chi cục Thuế Quận Ba Đình, TP. Hà Nội",
        address: "Tầng 12, Tòa nhà TAS Building, Số 28 Liễu Giai, Ba Đình, Hà Nội",
        phone: "024.3789.9999",
        repTitle: "Tổng Giám Đốc",
        repName: "Nguyễn Văn An",
        accountantTitle: "Kế toán trưởng",
        accountantName: "Trần Thị Mai Phương",
        email: "contact@viettax.vn",
        bankAccount: "19036888999018",
        bankName: "Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank) - CN Ba Đình",
        latitude: 21.034522,
        longitude: 105.815243,
        radiusMeters: 100,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Lỗi đọc thông tin doanh nghiệp" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);

    // Kiểm tra quyền hạn: Quản trị viên, kế toán trưởng, quản lý hoặc môi trường development
    if (user) {
      const roleUpper = normalizeRole(user.role);
      const isAllowed =
        roleUpper === "SUPER_ADMIN" ||
        roleUpper === "ACCOUNTANT" ||
        roleUpper === "DEPARTMENT_HEAD" ||
        user.username === "admin" ||
        user.employee_code === "ADMIN01";

      if (!isAllowed) {
        return NextResponse.json(
          { success: false, error: "Chỉ Quản trị viên (Admin) hoặc Quản lý mới có quyền cập nhật thông tin doanh nghiệp & vị trí công ty!" },
          { status: 403 }
        );
      }
    } else if (process.env.NODE_ENV !== "development") {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập quyền quản trị" }, { status: 401 });
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = CompanyInfoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const companyData = parsed.data;

    // Đảm bảo thư mục data/ tồn tại
    const dataDir = path.dirname(COMPANY_INFO_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    fs.writeFileSync(COMPANY_INFO_FILE, JSON.stringify(companyData, null, 2), "utf-8");

    return NextResponse.json({
      success: true,
      message: "Đã lưu thông tin doanh nghiệp và tọa độ văn phòng thành công!",
      data: companyData,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Lỗi lưu thông tin doanh nghiệp" },
      { status: 500 }
    );
  }
}
