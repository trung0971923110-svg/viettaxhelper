import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Route chuyển tiếp xác thực
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const next = requestUrl.searchParams.get("next") || "/";
  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
