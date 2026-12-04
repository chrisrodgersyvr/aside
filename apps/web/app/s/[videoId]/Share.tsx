"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranscript } from "hooks/use-transcript";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { SignedImageUrl } from "@/components/SignedImageUrl";
import {
	VideoStatusNotFoundError,
	videoStatusQueryOptions,
} from "@/lib/video-status-query";
import { ShareTopBar } from "./_components/ShareTopBar";
import { ShareVideo } from "./_components/ShareVideo";
import { TranscriptPanel } from "./_components/TranscriptPanel";
import type { VideoData } from "./types";

type TranscriptionStatus =
	| "PROCESSING"
	| "COMPLETE"
	| "ERROR"
	| "SKIPPED"
	| "NO_AUDIO";

interface ShareProps {
	data: VideoData;
	initialPlaybackUrl?: Promise<string | null>;
	viewerId?: string | null;
	header: React.ReactNode;
}

export const Share = ({
	data,
	initialPlaybackUrl,
	viewerId,
	header,
}: ShareProps) => {
	const router = useRouter();
	const searchParams = useSearchParams();
	const playerRef = useRef<HTMLVideoElement | null>(null);
	const isOwner = viewerId === data.owner.id;

	const { data: videoStatus, error: videoStatusError } = useQuery({
		...videoStatusQueryOptions(data.id),
		initialData: {
			transcriptionStatus:
				data.transcriptionStatus as TranscriptionStatus | null,
			name: data.name,
		},
		refetchInterval: (query) => {
			if (query.state.error instanceof VideoStatusNotFoundError) return false;
			const status = query.state.data?.transcriptionStatus;
			return !status || status === "PROCESSING" ? 2000 : false;
		},
		refetchIntervalInBackground: false,
		staleTime: 1000,
	});

	const videoWasDeleted = videoStatusError instanceof VideoStatusNotFoundError;
	useEffect(() => {
		if (videoWasDeleted) router.refresh();
	}, [videoWasDeleted, router]);

	const transcriptionStatus =
		videoStatus?.transcriptionStatus ?? data.transcriptionStatus;
	const { data: transcriptVtt } = useTranscript(data.id, transcriptionStatus);

	const handleSeek = useCallback((time: number) => {
		const video =
			playerRef.current ??
			(document.querySelector("video") as HTMLVideoElement | null);
		if (!video) return;
		try {
			video.currentTime = time;
		} catch (error) {
			console.error("Failed to seek video:", error);
		}
	}, []);

	const initialSeekDone = useRef(false);
	useEffect(() => {
		if (initialSeekDone.current) return;
		const tParam = searchParams.get("t");
		if (!tParam) return;
		const t = Number.parseInt(tParam, 10);
		if (!Number.isFinite(t) || t < 0) return;
		const timer = setInterval(() => {
			const video = playerRef.current;
			if (!video || video.readyState < 1) return;
			clearInterval(timer);
			initialSeekDone.current = true;
			handleSeek(t);
		}, 200);
		const stop = setTimeout(() => clearInterval(timer), 10000);
		return () => {
			clearInterval(timer);
			clearTimeout(stop);
		};
	}, [searchParams, handleSeek]);

	// Recorded with the camera circle in the frames: no avatar on top of it.
	const cameraCircle = Boolean(
		(data.metadata as { cameraCircle?: boolean } | null)?.cameraCircle,
	);

	const aspect =
		data.width && data.height && data.height > 0
			? Math.max(data.width / data.height, 1.2)
			: 16 / 9;

	return (
		<>
			<ShareTopBar />
			{header}
			<div className="grid gap-6 px-4 pb-8 mb-6 sm:px-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
				<div
					className={clsx(
						"relative rounded-3xl aside-grain bg-[var(--aside-green)] p-2 sm:mb-0",
						cameraCircle ? "mb-0" : "pb-10 mb-8 sm:pb-2",
					)}
				>
					<div
						className="relative isolate rounded-2xl bg-[var(--aside-green)]"
						style={{ aspectRatio: aspect }}
					>
						<ShareVideo
							initialPlaybackUrl={initialPlaybackUrl}
							data={data}
							transcriptVtt={transcriptVtt ?? null}
							canRetryProcessing={isOwner}
							ref={playerRef}
						/>
					</div>
					{!cameraCircle && (
					<div
						className="aside-face left-4 bottom-0 size-[72px] translate-y-1/2 shadow-[0_0_0_4px_var(--aside-page)] sm:-left-6 sm:top-[55%] sm:bottom-auto sm:translate-y-0 sm:size-24"
						aria-hidden
					>
						<SignedImageUrl
							image={data.owner.image}
							name={data.owner.name ?? "Someone"}
							className="size-full rounded-full"
							letterClass="aside-display text-3xl sm:text-5xl"
						/>
					</div>
					)}
				</div>
				<aside className="relative">
					<div className="flex flex-col max-h-[480px] lg:absolute lg:inset-x-0 lg:top-0 lg:max-h-full">
						<TranscriptPanel
							videoId={data.id}
							status={transcriptionStatus}
							vtt={transcriptVtt ?? null}
							canRetry={isOwner}
							onSeek={handleSeek}
							videoRef={playerRef}
						/>
					</div>
				</aside>
			</div>
		</>
	);
};
