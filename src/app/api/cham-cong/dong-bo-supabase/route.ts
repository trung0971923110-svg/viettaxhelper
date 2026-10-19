import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { syncAllAttendanceToSupabase } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  try {
    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const result = await syncAllAttendanceToSupabase();
    return NextResponse.json({ success: true, ...result });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi đồng bộ dữ liệu lên Supabase" },
      { status: 500 }
    );
  }
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const result = await syncAllAttendanceToSupabase();
    return NextResponse.json({ success: true, ...result });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi đồng bộ dữ liệu lên Supabase" },
      { status: 500 }
    );
  }
}
