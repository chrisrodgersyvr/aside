"use client";

import type { Video } from "@cap/web-domain";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import {
	getVideoDownloadInfo,
	type VideoDownloadVariant,
} from "@/actions/videos/download";
import { startBrowserDownload } from "@/lib/start-browser-download";

export function useVideoDownload(videoId: Video.VideoId) {
	const [isDownloading, setIsDownloading] = useState(false);

	const download = useCallback(
		(variant: VideoDownloadVariant) => {
			if (isDownloading) return;
			setIsDownloading(true);

			const run = async () => {
				const result = await getVideoDownloadInfo(videoId, variant);
				if (!result.success) {
					throw new Error(result.error);
				}

				startBrowserDownload(result.downloadUrl);
			};

			const promise = run();
			toast.promise(promise, {
				loading: "Preparing download...",
				success: "Download started",
				error: (error) =>
					error instanceof Error
						? error.message
						: "Could not download the video.",
			});
			promise.catch(() => undefined).finally(() => setIsDownloading(false));
		},
		[videoId, isDownloading],
	);

	return { download, isDownloading };
}
