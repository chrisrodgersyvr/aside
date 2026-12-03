"use client";

import type { Video } from "@cap/web-domain";
import { Effect, Option } from "effect";
import { useEffectQuery, useRpcClient } from "@/lib/EffectRuntime";
import {
	DAY,
	getStalledProcessingMessage,
	HOUR,
	MINUTE,
	SECOND,
	type UploadProgress,
} from "./upload-progress";

export function useUploadProgress(
	videoId: Video.VideoId,
	enabled: boolean,
): UploadProgress | null {
	const rpc = useRpcClient();

	const query = useEffectQuery({
		queryKey: ["getUploadProgress", videoId],
		queryFn: () =>
			rpc
				.GetUploadProgress(videoId)
				.pipe(Effect.map((v) => Option.getOrNull(v ?? Option.none()))),
		enabled,
		refetchInterval: (query) => {
			if (!enabled || !query.state.data) return false;

			const timeSinceUpdate = Date.now() - query.state.data.updatedAt.getTime();
			if (timeSinceUpdate > DAY) return 30 * SECOND;
			if (timeSinceUpdate > HOUR) return 15 * SECOND;
			else if (timeSinceUpdate > 5 * MINUTE) return 5 * SECOND;
			else return SECOND;
		},
	});

	if (!enabled) return null;
	if (query.isPending) return { status: "fetching" };
	if (!query.data) return null;

	const lastUpdated = new Date(query.data.updatedAt);
	const phase = query.data.phase;
	const stalledProcessingMessage = getStalledProcessingMessage({
		phase,
		updatedAt: lastUpdated,
		processingProgress: query.data.processingProgress,
		automaticRetry: query.data.automaticRetry,
	});

	if (phase === "complete") {
		return {
			status: "generating_thumbnail",
			lastUpdated,
			progress: 100,
		};
	}

	if (phase === "error") {
		return {
			status: "error",
			lastUpdated,
			errorMessage: Option.getOrNull(query.data.processingError),
			errorKind: query.data.processingErrorKind ?? null,
			hasRawFallback: query.data.hasRawFallback,
		};
	}

	if (stalledProcessingMessage) {
		return {
			status: "error",
			lastUpdated,
			errorMessage: stalledProcessingMessage,
			hasRawFallback: query.data.hasRawFallback,
		};
	}

	if (phase === "processing") {
		return {
			status: "processing",
			lastUpdated,
			progress: query.data.processingProgress,
			message: Option.getOrNull(query.data.processingMessage),
		};
	}

	if (phase === "generating_thumbnail") {
		return {
			status: "generating_thumbnail",
			lastUpdated,
			progress: query.data.processingProgress,
		};
	}

	const isUploadComplete =
		query.data.total > 0 && query.data.uploaded >= query.data.total;
	if (isUploadComplete) return null;

	if (Date.now() - lastUpdated.getTime() > 5 * MINUTE) {
		return {
			status: "failed",
			lastUpdated,
		};
	}

	return {
		status: "uploading",
		lastUpdated,
		progress:
			query.data.total === 0
				? 0
				: (query.data.uploaded / query.data.total) * 100,
	};
}
