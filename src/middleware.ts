import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/students",
  "/enquiries",
  "/batches",
  "/attendance",
  "/exams",
  "/materials",
  "/videos",
  "/assignments",
  "/doubts",
  "/gate",
  "/fees",
  "/notices",
  "/users",
  "/settings",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthenticated = request.cookies.get("edupulse_auth")?.value === "1";

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login" && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(isAuthenticated ? "/dashboard" : "/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/students/:path*",
    "/enquiries/:path*",
    "/batches/:path*",
    "/attendance/:path*",
    "/exams/:path*",
    "/materials/:path*",
    "/videos/:path*",
    "/assignments/:path*",
    "/doubts/:path*",
    "/gate/:path*",
    "/fees/:path*",
    "/notices/:path*",
    "/users/:path*",
    "/settings/:path*",
  ],
};
