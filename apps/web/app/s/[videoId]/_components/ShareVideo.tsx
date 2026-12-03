"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
	forwardRef,
	useCallback,
	useEffect,
	useImperativeHandle,
	useRef,
	useState,
} from "react";
import type { VideoData } from "../types";

const CapVideoPlayer = dynamic(() =>
	import("./CapVideoPlayer").then((m) => m.CapVideoPlayer),
);

export const ShareVideo = forwardRef<
	HTMLVideoElement,
	{
		data: VideoData;
		initialPlaybackUrl?: Promise<string | null>;
		transcriptVtt?: string | null;
		canRetryProcessing?: boolean;
	}
>(
	(
		{
			data,
			initialPlaybackUrl,
			transcriptVtt = null,
			canRetryProcessing = false,
		},
		ref,
	) => {
		const videoRef = useRef<HTMLVideoElement | null>(null);
		useImperativeHandle(ref, () => videoRef.current as HTMLVideoElement, []);
		const router = useRouter();
		const handleUploadComplete = useCallback(() => {
			router.refresh();
		}, [router]);

		const [captionsUrl, setCaptionsUrl] = useState<string | null>(null);

		useEffect(() => {
			if (!transcriptVtt?.includes("-->")) {
				setCaptionsUrl(null);
				return;
			}
			const url = URL.createObjectURL(
				new Blob([transcriptVtt], { type: "text/vtt" }),
			);
			setCaptionsUrl(url);
			return () => URL.revokeObjectURL(url);
		}, [transcriptVtt]);

		const videoSrc = `/api/playlist?userId=${data.owner.id}&videoId=${data.id}&videoType=mp4`;
		const rawFallbackSrc =
			data.source.type === "webMP4"
				? `/api/playlist?userId=${data.owner.id}&videoId=${data.id}&videoType=raw-preview`
				: undefined;

		return (
			<div className="relative h-full">
				<CapVideoPlayer
					videoId={data.id}
					mediaPlayerClassName="w-full h-full max-w-full max-h-full overflow-visible rounded-2xl"
					videoSrc={videoSrc}
					rawFallbackSrc={rawFallbackSrc}
					initialPlaybackUrl={initialPlaybackUrl}
					duration={data.duration}
					disableCaptions={captionsUrl === null}
					captionsSrc={captionsUrl ?? ""}
					videoRef={videoRef}
					enableCrossOrigin
					hasActiveUpload={data.hasActiveUpload}
					onUploadComplete={handleUploadComplete}
					canRetryProcessing={canRetryProcessing}
				/>
			</div>
		);
	},
);
