"use server";

import { db } from "@cap/database";
import { videos, videoUploads } from "@cap/database/schema";
import { provideOptionalAuth, VideosPolicy } from "@cap/web-backend";
import type { Video } from "@cap/web-domain";
import { eq } from "drizzle-orm";
import { Effect, Exit, Option } from "effect";
import * as EffectRuntime from "@/lib/server";
import { isBatchTranscriptionConfigured } from "@/lib/transcription-config";
import { transcribeVideo } from "../../lib/transcribe";

type TranscriptionStatus =
	| "PROCESSING"
	| "COMPLETE"
	| "ERROR"
	| "SKIPPED"
	| "NO_AUDIO";

export interface VideoStatusResult {
	transcriptionStatus: TranscriptionStatus | null;
	name: string | null;
	error?: string;
}

export async function getVideoStatus(
	videoId: Video.VideoId,
): Promise<VideoStatusResult | { success: false; reason?: "not_found" }> {
	if (!videoId) throw new Error("Video ID not provided");

	const exit = await Effect.gen(function* () {
		const videosPolicy = yield* VideosPolicy;
		const [video] = yield* Effect.promise(() =>
			db().select().from(videos).where(eq(videos.id, videoId)),
		);

		if (video) {
			yield* videosPolicy.canViewLoaded(
				video,
				Option.fromNullable(video.password),
			);
		}

		return video;
	}).pipe(provideOptionalAuth, EffectRuntime.runPromiseExit);

	if (Exit.isFailure(exit)) return { success: false };

	const video = exit.value;
	if (!video) return { success: false, reason: "not_found" };

	if (!video.transcriptionStatus && isBatchTranscriptionConfigured()) {
		const [activeUpload] = await db()
			.select({ videoId: videoUploads.videoId })
			.from(videoUploads)
			.where(eq(videoUploads.videoId, videoId))
			.limit(1);

		if (activeUpload) {
			return { transcriptionStatus: null, name: video.name };
		}

		transcribeVideo(videoId, video.ownerId).catch((error) => {
			console.error(
				`[Get Status] Error starting transcription for video ${videoId}:`,
				error,
			);
		});

		return { transcriptionStatus: "PROCESSING", name: video.name };
	}

	if (video.transcriptionStatus === "ERROR") {
		return {
			transcriptionStatus: "ERROR",
			name: video.name,
			error: "Transcription failed",
		};
	}

	return {
		transcriptionStatus:
			(video.transcriptionStatus as TranscriptionStatus) || null,
		name: video.name,
	};
}
