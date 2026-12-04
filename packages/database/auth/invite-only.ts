import { serverEnv } from "@cap/env";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { selfServeStatus, signupAllowlist } from "../aside-limits.ts";
import { db } from "../index.ts";
import { organizationInvites, users, videoViewerGrants } from "../schema.ts";

const DEFAULT_SESSION_HOURS = 24 * 30;

export function sessionMaxAgeSeconds() {
	const hours = Number(serverEnv().SESSION_MAX_AGE_HOURS);
	return Math.round(
		(Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_SESSION_HOURS) *
			3600,
	);
}

// With CAP_SIGNUP_MODE=invite-only an email may sign in when it is on
// CAP_SIGNUP_ALLOWLIST, already has an account, holds a pending, unexpired
// organization invite, or holds a live viewer grant on a video (the "specific
// people" link setting). Aside adds open signup on top: any other email may
// create an account while fewer than ASIDE_SELF_SERVE_LIMIT self-serve
// accounts exist. Past that the answer is "full" and the sign-in page offers
// the waitlist.
export type InviteOnlyDecision = "allowed" | "open-signup" | "full";

async function hasPendingInvite(normalized: string, fromOwnersOnly: boolean) {
	const owners = signupAllowlist();
	const rows = await db()
		.select({ invitedBy: users.email })
		.from(organizationInvites)
		.leftJoin(users, eq(users.id, organizationInvites.invitedByUserId))
		.where(
			and(
				eq(sql`LOWER(${organizationInvites.invitedEmail})`, normalized),
				eq(organizationInvites.status, "pending"),
				or(
					isNull(organizationInvites.expiresAt),
					gt(organizationInvites.expiresAt, new Date()),
				),
			),
		)
		.limit(20);
	if (!fromOwnersOnly) return rows.length > 0;
	return rows.some(
		(row) => row.invitedBy && owners.includes(row.invitedBy.toLowerCase()),
	);
}

// How a new account came in. Only the allowlist and invites sent by an
// allowlisted account are "invite"; everything else counts as self-serve.
// A failed lookup must not stop the account being made, so it falls back to
// "self_serve", the answer that counts toward the limit.
export async function signupSourceFor(
	email: string,
): Promise<"invite" | "self_serve"> {
	const normalized = email.trim().toLowerCase();
	if (signupAllowlist().includes(normalized)) return "invite";
	try {
		return (await hasPendingInvite(normalized, true)) ? "invite" : "self_serve";
	} catch (error) {
		console.warn(
			"Could not read the signup source, counting as self-serve",
			error,
		);
		return "self_serve";
	}
}

export async function inviteOnlySignInDecision(
	email: string,
): Promise<InviteOnlyDecision> {
	const normalized = email.trim().toLowerCase();

	if (signupAllowlist().includes(normalized)) return "allowed";

	const [existing] = await db()
		.select({ id: users.id })
		.from(users)
		.where(eq(users.email, normalized))
		.limit(1);
	if (existing) return "allowed";

	if (await hasPendingInvite(normalized, false)) return "allowed";

	const [grant] = await db()
		.select({ id: videoViewerGrants.id })
		.from(videoViewerGrants)
		.where(
			and(
				eq(videoViewerGrants.email, normalized),
				isNull(videoViewerGrants.revokedAt),
			),
		)
		.limit(1);
	if (grant) return "allowed";

	return (await selfServeStatus()).full ? "full" : "open-signup";
}

export async function mayUseInviteOnlySignIn(email: string) {
	return (await inviteOnlySignInDecision(email)) !== "full";
}
