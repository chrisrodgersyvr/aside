"use server";

import { db } from "@cap/database";
import { isAsideOwnerEmail, selfServeStatus } from "@cap/database/aside-limits";
import { isEmailShape } from "@cap/database/auth/domain-utils";
import { getCurrentUser } from "@cap/database/auth/session";
import { nanoId } from "@cap/database/helpers";
import { asideWaitlist } from "@cap/database/schema";
import { desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { inviteToWorkspace } from "@/actions/organization/workspace-people";
import { isRateLimited, RATE_LIMIT_IDS } from "@/lib/rate-limit";

export type WaitlistEntry = {
	id: string;
	email: string;
	createdAt: string;
	invitedAt: string | null;
};

export type WaitlistOverview = {
	entries: WaitlistEntry[];
	openSignups: { used: number; limit: number };
};

// Anyone may ask for a spot. The answer is the same whether or not the email
// was already on the list, so the form cannot be used to probe it.
export async function joinWaitlist(
	rawEmail: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
	const email = rawEmail.trim().toLowerCase();
	if (!isEmailShape(email) || email.length > 255) {
		return { ok: false, error: "Enter a valid email address." };
	}

	const limited = await Promise.all([
		isRateLimited(RATE_LIMIT_IDS.ASIDE_WAITLIST),
		isRateLimited(RATE_LIMIT_IDS.ASIDE_WAITLIST, { key: `email:${email}` }),
	]);
	if (limited.some(Boolean)) {
		return { ok: false, error: "Too many tries. Wait a few minutes." };
	}

	await db()
		.insert(asideWaitlist)
		.values({ id: nanoId(), email })
		.onDuplicateKeyUpdate({ set: { email: sql`${asideWaitlist.email}` } });

	return { ok: true };
}

async function requireOwner() {
	const user = await getCurrentUser();
	if (!user || !isAsideOwnerEmail(user.email)) return null;
	return user;
}

// Null for everyone but the owner, so the People section stays as it was.
export async function getWaitlistOverview(): Promise<WaitlistOverview | null> {
	if (!(await requireOwner())) return null;
	const [rows, status] = await Promise.all([
		db()
			.select()
			.from(asideWaitlist)
			.orderBy(desc(asideWaitlist.createdAt))
			.limit(200),
		selfServeStatus(),
	]);
	return {
		entries: rows.map((row) => ({
			id: row.id,
			email: row.email,
			createdAt: row.createdAt.toISOString(),
			invitedAt: row.invitedAt?.toISOString() ?? null,
		})),
		openSignups: { used: status.used, limit: status.limit },
	};
}

// Sends the same invite as "Invite by email". The owner's invites never count
// toward the open-signup limit, so this always lets the person in.
export async function inviteFromWaitlist(id: string) {
	if (!(await requireOwner())) throw new Error("Only the owner can do that");
	const [entry] = await db()
		.select()
		.from(asideWaitlist)
		.where(eq(asideWaitlist.id, id))
		.limit(1);
	if (!entry) throw new Error("They are no longer on the waitlist");

	await inviteToWorkspace(entry.email);
	await db()
		.update(asideWaitlist)
		.set({ invitedAt: new Date() })
		.where(eq(asideWaitlist.id, id));

	revalidatePath("/dashboard/settings/account");
	return { success: true };
}
