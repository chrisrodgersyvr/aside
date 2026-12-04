"use server";

import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import { videos } from "@cap/database/schema";
import type { Video } from "@cap/web-domain";
import { and, eq, sql } from "drizzle-orm";

/**
 * Marks a recording whose frames carry the camera circle, so the video page
 * does not lay the owner's avatar bubble on top of it. Owner only.
 */
export async function markCameraCircle(videoId: Video.VideoId) {
	const user = await getCurrentUser();
	if (!user || !videoId) throw new Error("Not signed in");

	await db()
		.update(videos)
		.set({
			metadata: sql`JSON_SET(COALESCE(${videos.metadata}, JSON_OBJECT()), '$.cameraCircle', true)`,
		})
		.where(and(eq(videos.id, videoId), eq(videos.ownerId, user.id)));

	return { success: true };
}
