"use server";

import { db } from "@cap/database";
import { isEmailShape } from "@cap/database/auth/domain-utils";
import { getCurrentUser } from "@cap/database/auth/session";
import { sendEmail } from "@cap/database/emails/config";
import { OrganizationInvite } from "@cap/database/emails/organization-invite";
import { nanoId } from "@cap/database/helpers";
import { findFallbackOrganization } from "@cap/database/organization-pointer";
import {
	organizationInvites,
	organizationMembers,
	users,
} from "@cap/database/schema";
import { serverEnv } from "@cap/env";
import { Organisation } from "@cap/web-domain";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { buildFacePng } from "@/lib/email-edge-thumbnail";
import { getUserImageBytes } from "@/lib/email-thumbnail";
import { isRateLimited, RATE_LIMIT_IDS } from "@/lib/rate-limit";
import { getOrganizationAccess } from "./authorization";

export type WorkspacePerson = {
	key: string;
	kind: "member" | "invite";
	name: string | null;
	email: string;
	isYou: boolean;
	canRemove: boolean;
};

async function requireWorkspaceManager() {
	const user = await getCurrentUser();
	if (!user) throw new Error("Unauthorized");
	const organizationId = user.activeOrganizationId;
	if (!organizationId) throw new Error("No workspace");
	const access = await getOrganizationAccess(user.id, organizationId);
	if (!access) throw new Error("Forbidden");
	return { user, organizationId, access, isManager: access.role !== "member" };
}

export async function listWorkspacePeople(): Promise<WorkspacePerson[]> {
	const { user, organizationId, access, isManager } =
		await requireWorkspaceManager();

	const [members, invites] = await Promise.all([
		db()
			.select({
				id: organizationMembers.id,
				userId: users.id,
				name: users.name,
				email: users.email,
			})
			.from(organizationMembers)
			.innerJoin(users, eq(organizationMembers.userId, users.id))
			.where(eq(organizationMembers.organizationId, organizationId)),
		db()
			.select({
				id: organizationInvites.id,
				email: organizationInvites.invitedEmail,
			})
			.from(organizationInvites)
			.where(
				and(
					eq(organizationInvites.organizationId, organizationId),
					eq(organizationInvites.status, "pending"),
				),
			),
	]);

	const people: WorkspacePerson[] = members.map((member) => ({
		key: `member:${member.id}`,
		kind: "member",
		name: member.name,
		email: member.email,
		isYou: member.userId === user.id,
		canRemove: isManager && member.userId !== access.ownerId,
	}));

	if (!people.some((person) => person.isYou)) {
		people.unshift({
			key: `member:${user.id}`,
			kind: "member",
			name: user.name,
			email: user.email,
			isYou: true,
			canRemove: false,
		});
	}

	return [
		...people,
		...invites.map(
			(invite): WorkspacePerson => ({
				key: `invite:${invite.id}`,
				kind: "invite",
				name: null,
				email: invite.email,
				isYou: false,
				canRemove: isManager,
			}),
		),
	];
}

export async function inviteToWorkspace(rawEmail: string) {
	const { user, organizationId, isManager } = await requireWorkspaceManager();
	if (!isManager) throw new Error("Only the owner can invite people");

	const email = rawEmail.trim().toLowerCase();
	if (!isEmailShape(email)) throw new Error("Enter a valid email address");

	const limited = await Promise.all(
		[
			`organization-invite:organization:${organizationId}`,
			`organization-invite:user:${user.id}`,
		].map((key) => isRateLimited(RATE_LIMIT_IDS.ORGANIZATION_INVITE, { key })),
	);
	if (limited.some(Boolean)) {
		throw new Error("Too many invites. Try again later");
	}

	const [existingMember] = await db()
		.select({ id: organizationMembers.id })
		.from(organizationMembers)
		.innerJoin(users, eq(organizationMembers.userId, users.id))
		.where(
			and(
				eq(organizationMembers.organizationId, organizationId),
				eq(users.email, email),
			),
		)
		.limit(1);
	if (existingMember) throw new Error("They are already here");

	const [existingInvite] = await db()
		.select({ id: organizationInvites.id })
		.from(organizationInvites)
		.where(
			and(
				eq(organizationInvites.organizationId, organizationId),
				eq(organizationInvites.invitedEmail, email),
				eq(organizationInvites.status, "pending"),
			),
		)
		.limit(1);
	if (existingInvite) throw new Error("They already have an invite");

	const inviteId = nanoId();
	await db().insert(organizationInvites).values({
		id: inviteId,
		organizationId,
		invitedEmail: email,
		invitedByUserId: user.id,
		role: "member",
	});

	const inviterName = user.name || "Someone";
	const result = await sendEmail({
		email,
		subject: `${inviterName} invited you to Aside`,
		react: OrganizationInvite({
			email,
			url: `${serverEnv().WEB_URL}/invite/${inviteId}`,
			senderName: inviterName,
			faceSrc: "cid:aside-face",
		}),
		attachments: [
			{
				filename: "face.png",
				content: await buildFacePng({
					name: inviterName,
					image: await getUserImageBytes(user.image),
				}),
				contentType: "image/png",
				contentId: "aside-face",
			},
		],
	}).catch((error: unknown) => ({ error: error as { name?: string } }));

	const error = result?.error;
	if (error && error.name !== "email_not_configured") {
		await db()
			.delete(organizationInvites)
			.where(eq(organizationInvites.id, inviteId));
		throw new Error("Could not send the invite email");
	}

	revalidatePath("/dashboard/settings/account");
	return { success: true };
}

export async function removeWorkspaceInvite(inviteId: string) {
	const { organizationId, isManager } = await requireWorkspaceManager();
	if (!isManager) throw new Error("Only the owner can remove invites");

	await db()
		.delete(organizationInvites)
		.where(
			and(
				eq(organizationInvites.id, inviteId),
				eq(organizationInvites.organizationId, organizationId),
			),
		);

	revalidatePath("/dashboard/settings/account");
}

export async function removeWorkspaceMember(memberId: string) {
	const { user, organizationId, access, isManager } =
		await requireWorkspaceManager();
	if (!isManager) throw new Error("Only the owner can remove people");

	await db().transaction(async (tx) => {
		const [member] = await tx
			.select({
				id: organizationMembers.id,
				userId: organizationMembers.userId,
				email: users.email,
				activeOrganizationId: users.activeOrganizationId,
				defaultOrgId: users.defaultOrgId,
			})
			.from(organizationMembers)
			.innerJoin(users, eq(organizationMembers.userId, users.id))
			.where(
				and(
					eq(organizationMembers.id, memberId),
					eq(organizationMembers.organizationId, organizationId),
				),
			)
			.limit(1)
			.for("update");

		if (!member) throw new Error("Member not found");
		if (member.userId === access.ownerId || member.userId === user.id) {
			throw new Error("You cannot remove yourself");
		}

		await tx
			.delete(organizationMembers)
			.where(eq(organizationMembers.id, member.id));
		await tx
			.delete(organizationInvites)
			.where(
				and(
					eq(organizationInvites.organizationId, organizationId),
					eq(organizationInvites.invitedEmail, member.email.toLowerCase()),
				),
			);

		if (
			member.activeOrganizationId === organizationId ||
			member.defaultOrgId === organizationId
		) {
			const fallback =
				(await findFallbackOrganization(tx, member.userId, organizationId))
					?.id ?? null;
			await tx
				.update(users)
				.set({
					...(member.activeOrganizationId === organizationId
						? {
								activeOrganizationId:
									fallback ?? Organisation.OrganisationId.make(""),
							}
						: {}),
					...(member.defaultOrgId === organizationId
						? { defaultOrgId: fallback }
						: {}),
				})
				.where(eq(users.id, member.userId));
		}
	});

	revalidatePath("/dashboard/settings/account");
}
