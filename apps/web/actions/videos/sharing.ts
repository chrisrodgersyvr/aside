"use server";

import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import {
	notifications,
	sharedVideos,
	spaceVideos,
	users,
	videos,
	videoViewerGrants,
} from "@cap/database/schema";
import type { Video } from "@cap/web-domain";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
	LINK_EXPIRY_OPTIONS,
	type LinkExpiryOption,
	linkExpiryFromOption,
} from "@/lib/link-expiry";
import type { SharingMode, SharingState } from "@/lib/sharing-state";

async function requireOwnedVideo(videoId: Video.VideoId) {
	const user = await getCurrentUser();
	if (!user) throw new Error("Unauthorized");
	const [video] = await db()
		.select({ ownerId: videos.ownerId })
		.from(videos)
		.where(eq(videos.id, videoId))
		.limit(1);
	if (!video || video.ownerId !== user.id) throw new Error("Unauthorized");
	return user;
}

const mergeSettings = (patch: Record<string, unknown>) =>
	sql`JSON_MERGE_PATCH(COALESCE(${videos.settings}, JSON_OBJECT()), CAST(${JSON.stringify(patch)} AS JSON))`;

export async function getVideoSharing(
	videoId: Video.VideoId,
): Promise<SharingState> {
	const user = await requireOwnedVideo(videoId);

	const [video] = await db()
		.select({ isPublic: videos.public, settings: videos.settings })
		.from(videos)
		.where(eq(videos.id, videoId))
		.limit(1);
	if (!video) throw new Error("Unauthorized");

	const [grants, opens] = await Promise.all([
		db()
			.select({
				email: videoViewerGrants.email,
				createdAt: videoViewerGrants.createdAt,
				name: users.name,
			})
			.from(videoViewerGrants)
			.leftJoin(users, eq(users.email, videoViewerGrants.email))
			.where(
				and(
					eq(videoViewerGrants.videoId, videoId),
					isNull(videoViewerGrants.revokedAt),
				),
			)
			.orderBy(videoViewerGrants.createdAt),
		db()
			.select({ email: users.email })
			.from(notifications)
			.innerJoin(
				users,
				sql`${users.id} = JSON_UNQUOTE(JSON_EXTRACT(${notifications.data}, '$.authorId'))`,
			)
			.where(
				and(
					eq(notifications.recipientId, user.id),
					eq(notifications.type, "view"),
					eq(notifications.videoId, videoId),
				),
			),
	]);

	const opened = new Set(opens.map((open) => open.email.toLowerCase()));
	const mode: SharingMode = video.isPublic
		? "link"
		: grants.length > 0
			? "people"
			: "private";

	return {
		mode,
		expiresAt: video.settings?.linkExpiresAt ?? null,
		allowDownload: video.settings?.disableDownloads === false,
		people: grants.map((grant) => ({
			email: grant.email,
			name: grant.name,
			invitedAt: grant.createdAt.toISOString(),
			status: opened.has(grant.email.toLowerCase()) ? "opened" : "pending",
		})),
	};
}

const revokeAllGrants = (videoId: Video.VideoId) =>
	db()
		.update(videoViewerGrants)
		.set({ revokedAt: new Date() })
		.where(
			and(
				eq(videoViewerGrants.videoId, videoId),
				isNull(videoViewerGrants.revokedAt),
			),
		);

export async function setVideoSharingMode(
	videoId: Video.VideoId,
	mode: SharingMode,
) {
	await requireOwnedVideo(videoId);
	await db()
		.update(videos)
		.set({
			public: mode === "link",
			settings: mergeSettings({ linkAccess: null }),
		})
		.where(eq(videos.id, videoId));
	if (mode === "private") await revokeAllGrants(videoId);
	revalidatePath(`/s/${videoId}`);
	revalidatePath("/dashboard/caps");
}

export async function setVideoLinkExpiry(
	videoId: Video.VideoId,
	option: LinkExpiryOption,
) {
	await requireOwnedVideo(videoId);
	if (!LINK_EXPIRY_OPTIONS.includes(option)) throw new Error("Invalid expiry");
	const linkExpiresAt = linkExpiryFromOption(option);
	await db()
		.update(videos)
		.set({ settings: mergeSettings({ linkExpiresAt }) })
		.where(eq(videos.id, videoId));
	revalidatePath(`/s/${videoId}`);
	revalidatePath("/dashboard/caps");
	return { linkExpiresAt };
}

export async function setVideoAllowDownload(
	videoId: Video.VideoId,
	allow: boolean,
) {
	await requireOwnedVideo(videoId);
	await db()
		.update(videos)
		.set({ settings: mergeSettings({ disableDownloads: !allow }) })
		.where(eq(videos.id, videoId));
	revalidatePath(`/s/${videoId}`);
}

export async function revokeVideoAccess(videoId: Video.VideoId) {
	await requireOwnedVideo(videoId);
	await db()
		.update(videos)
		.set({
			public: false,
			settings: mergeSettings({ linkAccess: null, linkExpiresAt: null }),
		})
		.where(eq(videos.id, videoId));
	await Promise.all([
		revokeAllGrants(videoId),
		db().delete(sharedVideos).where(eq(sharedVideos.videoId, videoId)),
		db().delete(spaceVideos).where(eq(spaceVideos.videoId, videoId)),
	]);
	revalidatePath(`/s/${videoId}`);
	revalidatePath("/dashboard/caps");
}
