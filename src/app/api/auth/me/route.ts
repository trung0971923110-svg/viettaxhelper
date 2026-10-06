import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decodeSessionCookie } from "@/lib/auth/session";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("company_session");

    if (!sessionCookie || !sessionCookie.value) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    const user = decodeSessionCookie(sessionCookie.value);

    if (user && user.username) {
      return NextResponse.json({ authenticated: true, user });
    }

    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  } catch (error) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
}
