import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Route chuyển tiếp xác thực
 */
export async function GET(request: NextRequest) {
  try {
    const requestUrl = new URL(request.url);
    const rawNext = requestUrl.searchParams.get("next") || "/";
    const safeNext =
      rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\")
        ? rawNext
        : "/";
    return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
  } catch {
    return NextResponse.redirect(new URL("/", request.url));
  }
}
