import crypto from "node:crypto";
import { db } from "@cap/database";
import { verificationTokens } from "@cap/database/schema";
import { serverEnv } from "@cap/env";

const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// next-auth v4 stores sha256(token + secret) and deletes the row when the
// link is used, so the link signs the viewer in once.
export const hashVerificationToken = (token: string, secret: string) =>
	crypto.createHash("sha256").update(`${token}${secret}`).digest("hex");

export async function createViewerSignInLink(
	email: string,
	returnPath: string,
): Promise<string> {
	const env = serverEnv();
	const identifier = email.trim().toLowerCase();
	const token = crypto.randomBytes(32).toString("base64url");
	const hashed = hashVerificationToken(token, env.NEXTAUTH_SECRET);
	const expires = new Date(Date.now() + LINK_TTL_MS);

	await db()
		.insert(verificationTokens)
		.values({ identifier, token: hashed, expires })
		.onDuplicateKeyUpdate({ set: { token: hashed, expires } });

	const url = new URL("/api/auth/callback/email", env.WEB_URL);
	url.searchParams.set("email", identifier);
	url.searchParams.set("token", token);
	url.searchParams.set("callbackUrl", returnPath);
	return url.toString();
}
