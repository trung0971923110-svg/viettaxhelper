import { NextResponse } from "next/server";
import {
  getAttendanceAdjustments,
  updateAttendanceAdjustmentStatus,
} from "@/lib/dich-vu/dich-vu-nhan-vien";

export async function GET() {
  try {
    const adjustments = await getAttendanceAdjustments();
    return NextResponse.json({ success: true, adjustments });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi lấy danh sách giải trình" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, status, reviewer } = body;

    if (!id || !status) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã giải trình hoặc trạng thái cập nhật" },
        { status: 400 }
      );
    }

    const result = await updateAttendanceAdjustmentStatus(id, status, reviewer || "Quản trị viên");
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.data });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý duyệt giải trình" },
      { status: 500 }
    );
  }
}
