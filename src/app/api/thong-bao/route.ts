import { NextResponse } from "next/server";
import { verifyAuthorization } from "@/lib/xac-thuc/phan-quyen";
import {
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
} from "@/lib/dich-vu/dich-vu-thong-bao";

// 1. GET: Lấy danh sách tất cả thông báo nội bộ công ty
export async function GET() {
  try {
    const list = await getAnnouncements();
    return NextResponse.json({
      success: true,
      announcements: list,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: (err instanceof Error ? err.message : String(err)) || "Lỗi khi tải thông báo" },
      { status: 500 }
    );
  }
}

// 2. POST: Đăng thông báo mới (Dành cho Quản trị viên / Admin)
export async function POST(req: Request) {
  try {
    const auth = await verifyAuthorization(req, "SUPER_ADMIN", "ADMIN");
    if (!auth.authorized) {
      return auth.response!;
    }
    const body = await req.json();
    const { title, content, category, priority, author, author_role, target_department, is_pinned, document_number, attachment_url } = body;

    if (!title || !content) {
      return NextResponse.json(
        { success: false, message: "Tiêu đề và nội dung thông báo không được để trống" },
        { status: 400 }
      );
    }

    const created = await createAnnouncement({
      title,
      content,
      category: category || "GENERAL",
      priority: priority || "NORMAL",
      author: author || "Ban Quản Trị",
      author_role: author_role || "SUPER_ADMIN",
      target_department: target_department || "ALL",
      is_pinned: !!is_pinned,
      document_number,
      attachment_url,
    });

    return NextResponse.json({
      success: true,
      message: "Đã đăng thông báo thành công",
      announcement: created,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: (err instanceof Error ? err.message : String(err)) || "Lỗi khi đăng thông báo" },
      { status: 500 }
    );
  }
}

// 3. DELETE: Xóa thông báo (Admin)
export async function DELETE(req: Request) {
  try {
    const auth = await verifyAuthorization(req, "SUPER_ADMIN", "ADMIN");
    if (!auth.authorized) {
      return auth.response!;
    }
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu ID thông báo cần xóa" },
        { status: 400 }
      );
    }

    const ok = await deleteAnnouncement(id);
    if (!ok) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy thông báo để xóa" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Đã xóa thông báo thành công",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: (err instanceof Error ? err.message : String(err)) || "Lỗi khi xóa thông báo" },
      { status: 500 }
    );
  }
}

// 4. PUT: Cập nhật thông báo (Admin)
export async function PUT(req: Request) {
  try {
    const auth = await verifyAuthorization(req, "SUPER_ADMIN", "ADMIN");
    if (!auth.authorized) {
      return auth.response!;
    }
    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu ID thông báo cần cập nhật" },
        { status: 400 }
      );
    }

    const updated = await updateAnnouncement(id, updates);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy thông báo để cập nhật" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Cập nhật thông báo thành công",
      announcement: updated,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: (err instanceof Error ? err.message : String(err)) || "Lỗi khi cập nhật thông báo" },
      { status: 500 }
    );
  }
}
