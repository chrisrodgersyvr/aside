import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import {
	organizationInvites,
	organizations,
	users,
} from "@cap/database/schema";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame, authPrimaryClass } from "../../_components/auth-frame";
import { InviteAccept } from "./InviteAccept";

type Props = {
	params: Promise<{ inviteId: string }>;
};

export const metadata: Metadata = { title: "Invitation" };

async function getInviteDetails(inviteId: string) {
	const query = await db()
		.select({
			invite: organizationInvites,
			organizationName: organizations.name,
			inviterName: users.name,
		})
		.from(organizationInvites)
		.leftJoin(
			organizations,
			eq(organizationInvites.organizationId, organizations.id),
		)
		.leftJoin(users, eq(organizationInvites.invitedByUserId, users.id))
		.where(eq(organizationInvites.id, inviteId));

	return query[0];
}

export default async function InvitePage(props: Props) {
	const params = await props.params;
	const inviteId = params.inviteId;
	const user = await getCurrentUser();
	const inviteDetails = await getInviteDetails(inviteId);

	const expired =
		inviteDetails?.invite.expiresAt != null &&
		inviteDetails.invite.expiresAt.getTime() < Date.now();

	if (
		!inviteDetails ||
		!inviteDetails.inviterName ||
		inviteDetails.invite.status !== "pending" ||
		expired
	) {
		return (
			<AuthFrame>
				<div className="flex flex-col gap-6">
					<div className="flex flex-col gap-3">
						<span className="aside-label text-[var(--aside-muted)]">
							Invitation
						</span>
						<h1 className="aside-display text-[44px] leading-[44px] tracking-[-0.04em] lg:text-[56px] lg:leading-[56px]">
							This invitation is no longer valid.
						</h1>
						<p className="text-base leading-6 text-[var(--aside-muted)]">
							It may have expired, been used already, or been withdrawn. Ask for
							a new one.
						</p>
					</div>
					<Link
						href={user ? "/dashboard/caps" : "/login"}
						className={authPrimaryClass}
					>
						{user ? "Go to your library" : "Sign in"}
					</Link>
				</div>
			</AuthFrame>
		);
	}

	return (
		<AuthFrame>
			<InviteAccept
				inviteId={inviteId}
				inviterName={inviteDetails.inviterName}
				invitedEmail={inviteDetails.invite.invitedEmail}
				signedInEmail={user?.email ?? null}
			/>
		</AuthFrame>
	);
}
