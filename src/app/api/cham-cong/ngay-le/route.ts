import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, authorizeRoles } from "@/lib/xac-thuc/phan-quyen";
import {
  getCompanyHolidaysFromSql,
  saveCompanyHolidayToSql,
  deleteCompanyHolidayFromSql,
  isPeriodLockedInSql,
  isSqlServerConfigured,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const HolidaySchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  date: z.string().regex(DATE_REGEX, "Ngày lễ phải có định dạng YYYY-MM-DD"),
  name: z.string().trim().min(2, "Tên ngày lễ tối thiểu 2 ký tự").max(255),
  workCoefficient: z.coerce.number().min(1).max(5).default(3.0),
  isPaid: z.boolean().default(true),
  note: z.string().max(500).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }
    const holidays = await getCompanyHolidaysFromSql();
    return NextResponse.json({ success: true, holidays });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi đọc danh sách ngày lễ" },
      { status: 500 }
    );
  }
}

export const POST = authorizeRoles("ADMIN")(async (request) => {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = HolidaySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Dữ liệu ngày lễ không hợp lệ." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const lockState = await isPeriodLockedInSql(d.date);
    if (lockState.locked) {
      return NextResponse.json(
        { success: false, message: lockState.reason || `Ngày ${d.date} thuộc kỳ đã chốt & khóa, không thể thêm/sửa ngày lễ.` },
        { status: 423 }
      );
    }

    const holiday = {
      id: d.id || `hol_${d.date}_${Date.now().toString(36)}`,
      date: d.date,
      name: d.name,
      workCoefficient: d.workCoefficient,
      isPaid: d.isPaid,
      note: d.note,
    };

    const ok = await saveCompanyHolidayToSql(holiday);
    if (!ok && isSqlServerConfigured()) {
      return NextResponse.json({ success: false, message: "Không thể lưu ngày lễ vào SQL Server." }, { status: 500 });
    }

    const holidays = await getCompanyHolidaysFromSql();
    return NextResponse.json({ success: true, holiday, holidays });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi lưu ngày lễ" },
      { status: 500 }
    );
  }
});

export const DELETE = authorizeRoles("ADMIN")(async (request) => {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ success: false, message: "Thiếu ID ngày lễ cần xóa" }, { status: 400 });
    }

    const existingList = await getCompanyHolidaysFromSql();
    const targetHoliday = existingList.find((h) => h.id === id);
    if (targetHoliday?.date) {
      const lockState = await isPeriodLockedInSql(targetHoliday.date);
      if (lockState.locked) {
        return NextResponse.json(
          { success: false, message: lockState.reason || `Ngày lễ ${targetHoliday.date} thuộc kỳ đã khóa, không thể xóa.` },
          { status: 423 }
        );
      }
    }

    const ok = await deleteCompanyHolidayFromSql(id);
    if (!ok && isSqlServerConfigured()) {
      return NextResponse.json({ success: false, message: "Không thể xóa ngày lễ khỏi SQL Server." }, { status: 500 });
    }
    const holidays = await getCompanyHolidaysFromSql();
    return NextResponse.json({ success: true, holidays });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi xóa ngày lễ" },
      { status: 500 }
    );
  }
});
