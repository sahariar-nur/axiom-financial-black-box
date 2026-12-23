import { NextResponse, type NextRequest } from "next/server";
import { getAuth0Client } from "./server/auth/auth0";
import { Auth0ConfigurationError, readAuth0Config } from "./server/auth/auth0-config";

export async function proxy(request: NextRequest) {
  try {
    readAuth0Config();
  } catch (error) {
    if (!(error instanceof Auth0ConfigurationError)) throw error;
    if (request.nextUrl.pathname === "/auth" || request.nextUrl.pathname.startsWith("/auth/")) {
      return NextResponse.json({ error: "Authentication is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.next();
  }
  return getAuth0Client().middleware(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
