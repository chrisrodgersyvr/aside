import { serverEnv } from "@cap/env";
import type { User } from "@cap/web-domain";
import { count, eq } from "drizzle-orm";
import { db } from "./index.ts";
import { users, videos } from "./schema.ts";

// Aside's two limits live here and nowhere else.

// How many videos one person can keep. Starting a recording or an upload is
// refused once they hold this many; deleting one makes room.
export const ASIDE_VIDEO_CAP = 10;

// How many accounts open signup may create. Accounts on CAP_SIGNUP_ALLOWLIST
// and people the owner invites never count and are never blocked. Past this,
// the sign-in page offers the waitlist instead.
export const ASIDE_SELF_SERVE_LIMIT = 10;

// Every video the person owns counts, archived ones included: the cap exists
// to bound storage.
export async function countOwnedVideos(userId: string) {
	const [row] = await db()
		.select({ total: count() })
		.from(videos)
		.where(eq(videos.ownerId, userId as User.UserId));
	return row?.total ?? 0;
}

export async function videoCapStatus(userId: string) {
	const used = await countOwnedVideos(userId);
	return { used, limit: ASIDE_VIDEO_CAP, full: used >= ASIDE_VIDEO_CAP };
}

export async function countSelfServeUsers() {
	const [row] = await db()
		.select({ total: count() })
		.from(users)
		.where(eq(users.signupSource, "self_serve"));
	return row?.total ?? 0;
}

export async function selfServeStatus() {
	const used = await countSelfServeUsers();
	return {
		used,
		limit: ASIDE_SELF_SERVE_LIMIT,
		full: used >= ASIDE_SELF_SERVE_LIMIT,
	};
}

export function signupAllowlist() {
	return (serverEnv().CAP_SIGNUP_ALLOWLIST ?? "")
		.split(",")
		.map((entry) => entry.trim().toLowerCase())
		.filter(Boolean);
}

// The first address on CAP_SIGNUP_ALLOWLIST runs Aside: only that account
// sees the waitlist and the open-signup count.
export function isAsideOwnerEmail(email: string | null | undefined) {
	const owner = signupAllowlist()[0];
	return Boolean(owner && email && email.trim().toLowerCase() === owner);
}
