import { db } from "@cap/database";
import { videos } from "@cap/database/schema";
import {
	findScreenshotObjectKey,
	ImageUploads,
	Storage,
} from "@cap/web-backend";
import { getCustomThumbnailKey } from "@cap/web-backend/src/Storage/custom-thumbnail";
import { getPublishedRecordingThumbnailKey } from "@cap/web-backend/src/Storage/recording-output";
import type { ImageUpload, Video } from "@cap/web-domain";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { runPromise } from "@/lib/server";
import { decodeStorageVideo } from "@/lib/video-storage";

// Emails carry the thumbnail inline, so recipients never need a public
// storage URL or a signed link that could leak a private video.
export async function getVideoThumbnailBytes(
	videoId: Video.VideoId,
): Promise<Buffer | null> {
	try {
		const [row] = await db()
			.select()
			.from(videos)
			.where(eq(videos.id, videoId));
		if (!row) return null;
		const video = decodeStorageVideo(row);
		const [bucket] = await Storage.getAccessForVideo(video).pipe(runPromise);
		let key =
			getCustomThumbnailKey(row) ?? getPublishedRecordingThumbnailKey(video);
		if (!key) {
			const list = await bucket
				.listObjects({ prefix: `${video.ownerId}/${video.id}/` })
				.pipe(runPromise);
			key = findScreenshotObjectKey(list.Contents || []) ?? undefined;
		}
		if (!key) return null;
		const url = await bucket
			.getInternalSignedObjectUrl(key, { expiresIn: 60 })
			.pipe(runPromise);
		const response = await fetch(url);
		if (!response.ok) return null;
		return Buffer.from(await response.arrayBuffer());
	} catch (error) {
		console.error("Could not load thumbnail for email", error);
		return null;
	}
}

export async function getUserImageBytes(
	image: string | null | undefined,
): Promise<Buffer | null> {
	if (!image) return null;
	try {
		const url = await Effect.gen(function* () {
			const imageUploads = yield* ImageUploads;
			return yield* imageUploads.resolveImageUrl(
				image as ImageUpload.ImageUrlOrKey,
			);
		}).pipe(runPromise);
		const response = await fetch(url);
		if (!response.ok) return null;
		return Buffer.from(await response.arrayBuffer());
	} catch (error) {
		console.error("Could not load sender image for email", error);
		return null;
	}
}
