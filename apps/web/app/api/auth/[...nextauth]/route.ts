import { authOptions } from "@cap/database/auth/auth-options";
import { normalizeSignInEmail } from "@cap/database/auth/domain-utils";
import { serverEnv } from "@cap/env";
import { NextRequest, NextResponse } from "next/server";
import NextAuth from "next-auth";
import {
	isEmailCodeSendLimited,
	isEmailCodeVerifyLimited,
} from "@/lib/email-code-rate-limit";
import { isRateLimited, RATE_LIMIT_IDS } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function readSignInBody(request: NextRequest) {
	if (request.method !== "POST") return null;
	try {
		const contentType = request.headers.get("content-type");
		if (contentType?.includes("application/json")) {
			const body: unknown = await request.clone().json();
			if (!body || typeof body !== "object") return null;
			const payload = body as Record<string, unknown>;
			return {
				json: payload.json === "true",
				email: typeof payload.email === "string" ? payload.email : null,
			};
		}
		if (contentType?.includes("application/x-www-form-urlencoded")) {
			const body = new URLSearchParams(await request.clone().text());
			return { json: body.get("json") === "true", email: body.get("email") };
		}
	} catch {
		return null;
	}
	return null;
}

function authErrorUrl(error: string) {
	const url = new URL("/api/auth/error", serverEnv().WEB_URL);
	url.searchParams.set("error", error);
	return url.toString();
}

async function emailCodeLimitResponse(
	request: NextRequest,
	nextauth: string[],
) {
	if (nextauth[1] !== "email") return null;
	if (nextauth[0] === "signin" && request.method === "POST") {
		const body = await readSignInBody(request);
		const email = normalizeSignInEmail(body?.email);
		const limited =
			Boolean(email) &&
			((await isEmailCodeSendLimited(email as string, request.headers)) ||
				(await isRateLimited(RATE_LIMIT_IDS.ASIDE_SIGNUP, {
					headers: request.headers,
				})));
		if (!limited) return null;
		const url = authErrorUrl("EmailSignin");
		return body?.json
			? NextResponse.json({ url }, { status: 429 })
			: NextResponse.redirect(url, 302);
	}
	if (nextauth[0] === "callback") {
		const query = request.nextUrl.searchParams;
		const rawEmail = query.get("email");
		const email = normalizeSignInEmail(rawEmail);
		if (rawEmail && !email) {
			return NextResponse.redirect(authErrorUrl("Verification"), 302);
		}
		if (
			!email ||
			!query.get("token") ||
			!(await isEmailCodeVerifyLimited(email, request.headers))
		) {
			return null;
		}
		return NextResponse.redirect(authErrorUrl("Verification"), 302);
	}
	return null;
}

function withSignInEmailIdentifier(request: NextRequest, nextauth: string[]) {
	if (nextauth[0] !== "callback" || nextauth[1] !== "email") return request;
	const email = request.nextUrl.searchParams.get("email");
	const identifier = normalizeSignInEmail(email);
	if (!identifier || identifier === email) return request;
	const url = request.nextUrl.clone();
	url.searchParams.set("email", identifier);
	return new NextRequest(url, request);
}

async function handler(
	request: NextRequest,
	context: { params: Promise<{ nextauth: string[] }> },
) {
	const { nextauth } = await context.params;
	const limitedResponse = await emailCodeLimitResponse(request, nextauth);
	if (limitedResponse) return limitedResponse;
	return NextAuth(
		withSignInEmailIdentifier(request, nextauth),
		context,
		authOptions(),
	);
}

export { handler as GET, handler as POST };
