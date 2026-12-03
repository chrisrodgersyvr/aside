import { type NextRequest, NextResponse } from "next/server";

export function proxy(_request: NextRequest) {
	const response = NextResponse.next();
	response.headers.set("X-Frame-Options", "SAMEORIGIN");
	response.headers.set("Content-Security-Policy", "frame-ancestors 'self'");
	return response;
}

export const config = {
	matcher: [
		"/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
	],
};
