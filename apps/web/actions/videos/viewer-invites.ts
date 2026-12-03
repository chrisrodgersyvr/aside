"use server";

import { db } from "@cap/database";
import { isEmailShape } from "@cap/database/auth/domain-utils";
import { getCurrentUser } from "@cap/database/auth/session";
import { sendEmail } from "@cap/database/emails/config";
import { VideoViewerInvite } from "@cap/database/emails/video-viewer-invite";
import { nanoId } from "@cap/database/helpers";
import { videos, videoViewerGrants } from "@cap/database/schema";
import { serverEnv } from "@cap/env";
import type { Video } from "@cap/web-domain";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { PRODUCT_NAME } from "@/lib/brand";
import { buildEdgeThumbnail } from "@/lib/email-edge-thumbnail";
import {
	getUserImageBytes,
	getVideoThumbnailBytes,
} from "@/lib/email-thumbnail";
import { isRateLimited, RATE_LIMIT_IDS } from "@/lib/rate-limit";
import { createViewerSignInLink } from "@/lib/viewer-sign-in-link";

async function getOwnedVideo(videoId: Video.VideoId) {
	const user = await getCurrentUser();
	if (!user) throw new Error("Unauthorized");

	const [video] = await db()
		.select({ id: videos.id, name: videos.name, ownerId: videos.ownerId })
		.from(videos)
		.where(eq(videos.id, videoId))
		.limit(1);

	if (!video || video.ownerId !== user.id) throw new Error("Unauthorized");
	return { user, video };
}

function normalizeEmail(email: string) {
	const normalized = email.trim().toLowerCase();
	if (normalized.length > 254 || !isEmailShape(normalized)) {
		return null;
	}
	return normalized;
}

export async function inviteVideoViewer(videoId: Video.VideoId, email: string) {
	const { user, video } = await getOwnedVideo(videoId);
	const normalizedEmail = normalizeEmail(email);
	if (!normalizedEmail) {
		return { success: false, error: "Enter a valid email address" } as const;
	}

	const [existingGrant] = await db()
		.select({ revokedAt: videoViewerGrants.revokedAt })
		.from(videoViewerGrants)
		.where(
			and(
				eq(videoViewerGrants.videoId, videoId),
				eq(videoViewerGrants.email, normalizedEmail),
			),
		)
		.limit(1);

	if (existingGrant && !existingGrant.revokedAt) {
		return { success: true, alreadyAdded: true, emailSent: false } as const;
	}

	if (
		await isRateLimited(RATE_LIMIT_IDS.ORGANIZATION_INVITE, {
			key: `video-viewer-invite:user:${user.id}`,
		})
	) {
		return {
			success: false,
			error: "Too many invites sent. Please try again later.",
		} as const;
	}

	await db()
		.insert(videoViewerGrants)
		.values({
			id: nanoId(),
			videoId,
			email: normalizedEmail,
			invitedByUserId: user.id,
		})
		.onDuplicateKeyUpdate({
			set: { revokedAt: null, invitedByUserId: user.id },
		});

	revalidatePath(`/s/${videoId}`);

	let emailSent = false;
	try {
		const thumbnail = await buildEdgeThumbnail({
			thumbnail: await getVideoThumbnailBytes(videoId),
			senderName: user.name ?? user.email,
			senderImage: await getUserImageBytes(user.image),
		});
		const result = await sendEmail({
			email: normalizedEmail,
			subject: `${user.name ?? "Someone"} sent you an ${PRODUCT_NAME.toLowerCase()}: ${video.name}`,
			react: VideoViewerInvite({
				email: normalizedEmail,
				videoName: video.name,
				senderName: user.name ?? user.email,
				thumbnailSrc: "cid:aside-thumbnail",
				url: await createViewerSignInLink(normalizedEmail, `/s/${videoId}`),
				productName: PRODUCT_NAME,
				sentFrom: new URL(serverEnv().WEB_URL).host,
			}),
			attachments: [
				{
					filename: "preview.png",
					content: thumbnail,
					contentType: "image/png",
					contentId: "aside-thumbnail",
				},
			],
		});
		emailSent = Boolean(result?.data && !result.error);
		if (result?.error) {
			console.error("Failed to email video viewer invitation:", result.error);
		}
	} catch (error) {
		console.error("Failed to email video viewer invitation:", error);
	}

	return { success: true, alreadyAdded: false, emailSent } as const;
}

export async function revokeVideoViewer(videoId: Video.VideoId, email: string) {
	await getOwnedVideo(videoId);
	const normalizedEmail = normalizeEmail(email);
	if (!normalizedEmail) throw new Error("Enter a valid email address");
	await db()
		.update(videoViewerGrants)
		.set({ revokedAt: new Date() })
		.where(
			and(
				eq(videoViewerGrants.videoId, videoId),
				eq(videoViewerGrants.email, normalizedEmail),
				isNull(videoViewerGrants.revokedAt),
			),
		);

	revalidatePath(`/s/${videoId}`);
	return { success: true };
}
