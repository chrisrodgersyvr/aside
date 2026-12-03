import { serverEnv } from "@cap/env";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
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

// With CAP_SIGNUP_MODE=invite-only nobody can create an account on their own.
// An email may sign in when it already has an account, holds a pending,
// unexpired organization invite, or holds a live viewer grant on a video
// (the "specific people" link setting). CAP_SIGNUP_ALLOWLIST seeds the first
// accounts.
export async function mayUseInviteOnlySignIn(email: string) {
	const normalized = email.trim().toLowerCase();

	const allowlist = (serverEnv().CAP_SIGNUP_ALLOWLIST ?? "")
		.split(",")
		.map((entry) => entry.trim().toLowerCase())
		.filter(Boolean);
	if (allowlist.includes(normalized)) return true;

	const [existing] = await db()
		.select({ id: users.id })
		.from(users)
		.where(eq(users.email, normalized))
		.limit(1);
	if (existing) return true;

	const [invite] = await db()
		.select({ id: organizationInvites.id })
		.from(organizationInvites)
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
		.limit(1);
	if (invite) return true;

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
	return Boolean(grant);
}
