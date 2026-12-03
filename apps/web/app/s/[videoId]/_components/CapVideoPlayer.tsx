"use client";

import type { Video } from "@cap/web-domain";
import { faPlay } from "@fortawesome/free-solid-svg-icons/faPlay";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { retryVideoProcessing } from "@/actions/video/retry-processing";
import { FontAwesomeIcon } from "@/components/FontAwesomeIcon";
import { bindCaptionTrackCueText } from "./caption-tracks";
import { resolveInitialPlaybackUrl } from "./initial-playback-url";
import {
	capturePlayback,
	createSourceRefreshBudget,
	holdDisplayedTime,
	isMediaLoadError,
	isSignedMediaUrl,
	type PlaybackSnapshot,
	signedUrlRefreshDueAt,
	sourceMayHaveExpired,
	trackPlaybackIntent,
	whenSourceRefreshDue,
} from "./media-source-refresh";
import {
	createLevelPatchedMp4ObjectUrl,
	isIosSafari,
	probeAvcFromUrl,
	shouldPatchAvcLevelForIos,
} from "./mp4-level-patch";
import { PlayerStatus, playerStatusButtonClass } from "./PlayerStatus";
import {
	type ResolvedPlaybackSource,
	resolvePlaybackSource,
	shouldFallbackToRawPlaybackSource,
} from "./playback-source";
import { replayMissedMediaEvents } from "./replay-missed-media-events";
import {
	canRetryFailedProcessing,
	getUploadFailureMessage,
	shouldDeferPlaybackSource,
	shouldReloadPlaybackAfterUploadCompletes,
	type UploadProgress,
} from "./upload-progress";
import { VideoPoster, VideoPreviewGif } from "./VideoPreviewGif";
import {
	MediaPlayer,
	MediaPlayerCaptions,
	MediaPlayerControls,
	MediaPlayerError,
	MediaPlayerFullscreen,
	MediaPlayerLoading,
	MediaPlayerPlay,
	MediaPlayerPlaybackSpeed,
	MediaPlayerSeek,
	MediaPlayerTime,
	MediaPlayerVideo,
	MediaPlayerVolumeIndicator,
} from "./video/media-player";
import { captureVideoFrameDataUrl } from "./video-frame-thumbnail";

// Mounted only mid-upload; its RPC client drags the Effect runtime along, so
// keeping it behind a dynamic import keeps that chunk off finished videos.
const UploadProgressTracker = dynamic(() => import("./UploadProgressTracker"), {
	ssr: false,
});

function getProgressStatusLine(
	status: "uploading" | "processing" | "generating_thumbnail",
) {
	switch (status) {
		case "processing":
			return "Processing the recording";
		case "generating_thumbnail":
			return "Finishing up";
		default:
			return "Uploading the recording";
	}
}

interface Props {
	videoSrc: string;
	initialPlaybackUrl?: Promise<string | null>;
	// The same signed MP4 URL, resolved on the server so the <video> is in the
	// HTML and loads before hydration. Only set for the storage CDN.
	serverPlaybackUrl?: string | null;
	rawFallbackSrc?: string;
	videoId: Video.VideoId;
	captionsSrc: string;
	disableCaptions?: boolean;
	captionsInitiallyOff?: boolean;
	videoRef: React.RefObject<HTMLVideoElement | null>;
	mediaPlayerClassName?: string;
	autoplay?: boolean;
	muted?: boolean;
	enableCrossOrigin?: boolean;
	hasActiveUpload: boolean | undefined;
	canRetryProcessing?: boolean;
	duration?: number | null;
	onUploadComplete?: () => void;
	posterUrl?: string | null;
}

const FRAME_COVER_LEAD_MS = 100;

type HeldTimeRef = { current: (() => void) | null };

function replaceHeldTime(
	ref: HeldTimeRef,
	video: HTMLVideoElement,
	time: number,
) {
	const previous = ref.current;
	ref.current = holdDisplayedTime(video, time);
	previous?.();
}

function releaseHeldTime(ref: HeldTimeRef) {
	const release = ref.current;
	ref.current = null;
	release?.();
}

export function CapVideoPlayer({
	videoSrc,
	initialPlaybackUrl,
	serverPlaybackUrl = null,
	rawFallbackSrc,
	videoId,
	captionsSrc,
	disableCaptions,
	captionsInitiallyOff = false,
	videoRef,
	mediaPlayerClassName,
	autoplay = false,
	muted = false,
	enableCrossOrigin = false,
	hasActiveUpload,
	canRetryProcessing = false,
	duration: fallbackDuration,
	onUploadComplete,
	posterUrl = null,
}: Props) {
	const [currentCue, setCurrentCue] = useState<string>("");
	const [controlsVisible, setControlsVisible] = useState(false);
	const [toggleCaptions, setToggleCaptions] = useState(!captionsInitiallyOff);
	const [showPlayButton, setShowPlayButton] = useState(false);
	const [videoLoaded, setVideoLoaded] = useState(false);
	const [hasPlayedOnce, setHasPlayedOnce] = useState(false);
	const [isMobile, setIsMobile] = useState(false);
	const [hasError, setHasError] = useState(false);
	const [
		isRefreshingInitialPlaybackSource,
		setIsRefreshingInitialPlaybackSource,
	] = useState(false);
	const [isRetryingProcessing, setIsRetryingProcessing] = useState(false);
	const [playerDuration, setPlayerDuration] = useState(fallbackDuration ?? 0);
	const [preferredSource, setPreferredSource] = useState<"mp4" | "raw">("mp4");
	const [hasTriedRawFallback, setHasTriedRawFallback] = useState(false);
	const [iosLevelPatchedUrl, setIosLevelPatchedUrl] = useState<string | null>(
		null,
	);
	const queryClient = useQueryClient();
	// A server-rendered source has already used the initial URL, so a refetch
	// after a media error goes straight to the playlist route and raw fallback.
	const initialPlaybackUrlUsed = useRef<Promise<string | null> | undefined>(
		serverPlaybackUrl ? initialPlaybackUrl : undefined,
	);
	const hasRetriedInitialPlaybackSource = useRef(false);
	const initialPlaybackSourceRetryPending = useRef(false);
	const playbackToRestore = useRef<
		(PlaybackSnapshot & { sourceUrl: string; loadStarted?: true }) | null
	>(null);
	const signedSourceRefreshes = useRef(createSourceRefreshBudget());
	const sourceObtainedAt = useRef(Date.now());
	const heldTime = useRef<(() => void) | null>(null);

	useEffect(() => {
		const checkMobile = () => {
			setIsMobile(window.innerWidth < 640);
		};

		checkMobile();
		window.addEventListener("resize", checkMobile);

		return () => window.removeEventListener("resize", checkMobile);
	}, []);

	// Mirrors what `useUploadProgress(id, enabled)` returned inline: null when
	// idle, "fetching" from the first enabled render. The hook itself now lives
	// in the lazily-mounted tracker so finished videos skip its Effect chunk.
	const trackUploadProgress = hasActiveUpload || false;
	const [uploadProgressRaw, setUploadProgressRaw] =
		useState<UploadProgress | null>(
			trackUploadProgress ? { status: "fetching" } : null,
		);
	useEffect(() => {
		// Both directions of an enable/disable flip mirror the old inline hook:
		// tracking starting mid-session reads "fetching" immediately (the lazy
		// tracker hasn't mounted yet), and stopping reads null.
		setUploadProgressRaw(trackUploadProgress ? { status: "fetching" } : null);
	}, [trackUploadProgress]);
	const uploadProgress = videoLoaded ? null : uploadProgressRaw;
	const isUploading = uploadProgress?.status === "uploading";
	const isProcessing = uploadProgress?.status === "processing";
	const isGeneratingThumbnail =
		uploadProgress?.status === "generating_thumbnail";
	const hasActiveProgress =
		isUploading || isProcessing || isGeneratingThumbnail;
	const shouldDeferResolvedSource = shouldDeferPlaybackSource(uploadProgress);

	const resolvedSrc = useQuery<ResolvedPlaybackSource | null>({
		queryKey: [
			"resolvedSrc",
			videoSrc,
			rawFallbackSrc,
			enableCrossOrigin,
			preferredSource,
		],
		queryFn: shouldDeferResolvedSource
			? skipToken
			: async () => {
					const useInitialUrl =
						preferredSource === "mp4" &&
						initialPlaybackUrl !== initialPlaybackUrlUsed.current;
					if (useInitialUrl)
						initialPlaybackUrlUsed.current = initialPlaybackUrl;
					return resolvePlaybackSource({
						videoSrc,
						initialUrl: useInitialUrl
							? await resolveInitialPlaybackUrl(initialPlaybackUrl)
							: undefined,
						rawFallbackSrc,
						enableCrossOrigin,
						preferredSource,
					});
				},
		initialData:
			serverPlaybackUrl && preferredSource === "mp4"
				? {
						url: serverPlaybackUrl,
						type: "mp4",
						supportsCrossOrigin: enableCrossOrigin,
						fromInitialUrl: true,
						fromServer: true,
					}
				: undefined,
		refetchOnWindowFocus: false,
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	});

	useEffect(() => {
		void videoSrc;
		void rawFallbackSrc;
		setVideoLoaded(false);
		setHasError(false);
		setShowPlayButton(false);
		setPreferredSource("mp4");
		setHasTriedRawFallback(false);
		hasRetriedInitialPlaybackSource.current = false;
		initialPlaybackSourceRetryPending.current = false;
		playbackToRestore.current = null;
		releaseHeldTime(heldTime);
		signedSourceRefreshes.current = createSourceRefreshBudget();
		setIsRefreshingInitialPlaybackSource(false);
	}, [videoSrc, rawFallbackSrc]);

	useEffect(() => {
		const resolvedUrl = resolvedSrc.data?.url;
		const resolvedType = resolvedSrc.data?.type;
		sourceObtainedAt.current = Date.now();

		setIosLevelPatchedUrl((previous) => {
			if (previous) URL.revokeObjectURL(previous);
			return null;
		});

		if (!resolvedUrl || resolvedType !== "mp4") {
			return;
		}

		if (
			typeof window === "undefined" ||
			!isIosSafari(window.navigator?.userAgent)
		) {
			return;
		}

		const controller = new AbortController();
		let cancelled = false;
		let createdUrl: string | null = null;

		(async () => {
			const probe = await probeAvcFromUrl(resolvedUrl, {
				signal: controller.signal,
			});

			if (cancelled) return;
			if (!shouldPatchAvcLevelForIos(probe)) return;

			const patched = await createLevelPatchedMp4ObjectUrl(resolvedUrl, {
				signal: controller.signal,
			});

			if (cancelled || !patched) {
				if (patched) URL.revokeObjectURL(patched.objectUrl);
				return;
			}

			if (!patched.patched) {
				URL.revokeObjectURL(patched.objectUrl);
				return;
			}

			createdUrl = patched.objectUrl;
			setIosLevelPatchedUrl(patched.objectUrl);
		})();

		return () => {
			cancelled = true;
			controller.abort();
			if (createdUrl) URL.revokeObjectURL(createdUrl);
		};
	}, [resolvedSrc.data?.url, resolvedSrc.data?.type]);

	const currentSourceUrl = resolvedSrc.data?.url;
	const currentSourceType = resolvedSrc.data?.type;
	useEffect(() => {
		const video = videoRef.current;
		if (
			!video ||
			!currentSourceUrl ||
			!currentSourceType ||
			iosLevelPatchedUrl ||
			!isSignedMediaUrl(currentSourceUrl)
		)
			return;
		const dueAt = signedUrlRefreshDueAt(currentSourceUrl);
		if (dueAt === null) return;
		const intent = trackPlaybackIntent(video);
		const stopDueCheck = whenSourceRefreshDue(video, dueAt, async () => {
			if (initialPlaybackSourceRetryPending.current) return false;
			const fresh = await resolvePlaybackSource({
				videoSrc,
				rawFallbackSrc,
				enableCrossOrigin,
				preferredSource,
			});
			if (
				!fresh ||
				fresh.type !== currentSourceType ||
				fresh.url === currentSourceUrl ||
				videoRef.current !== video ||
				initialPlaybackSourceRetryPending.current ||
				playbackToRestore.current
			)
				return false;
			// Safari can take a frame or two to show a newly drawn canvas, so the
			// still goes up before the source is swapped out from under it.
			replaceHeldTime(heldTime, video, video.currentTime);
			const coverHold = heldTime.current;
			await new Promise((resolve) => setTimeout(resolve, FRAME_COVER_LEAD_MS));
			if (
				videoRef.current !== video ||
				initialPlaybackSourceRetryPending.current
			) {
				if (heldTime.current === coverHold) releaseHeldTime(heldTime);
				return false;
			}
			replaceHeldTime(heldTime, video, video.currentTime);
			const snapshot = capturePlayback(video, intent.isPlaying());
			playbackToRestore.current = { ...snapshot, sourceUrl: currentSourceUrl };
			if (!snapshot.wasPlaying) video.autoplay = false;
			setIsRefreshingInitialPlaybackSource(true);
			queryClient.setQueryData(
				[
					"resolvedSrc",
					videoSrc,
					rawFallbackSrc,
					enableCrossOrigin,
					preferredSource,
				],
				fresh,
			);
			return true;
		});
		return () => {
			stopDueCheck();
			intent.stop();
		};
	}, [
		currentSourceType,
		currentSourceUrl,
		enableCrossOrigin,
		iosLevelPatchedUrl,
		preferredSource,
		queryClient,
		rawFallbackSrc,
		videoRef,
		videoSrc,
	]);

	useEffect(() => {
		return () => {
			releaseHeldTime(heldTime);
			setIosLevelPatchedUrl((previous) => {
				if (previous) URL.revokeObjectURL(previous);
				return null;
			});
		};
	}, []);

	useEffect(() => {
		setPlayerDuration(fallbackDuration ?? 0);
	}, [fallbackDuration]);

	useEffect(() => {
		const video = videoRef.current;
		if (!video) return;

		const handleLoadedMetadata = () => {
			if (Number.isFinite(video.duration) && video.duration > 0) {
				setPlayerDuration(video.duration);
			}
		};

		if (Number.isFinite(video.duration) && video.duration > 0) {
			setPlayerDuration(video.duration);
		}

		video.addEventListener("loadedmetadata", handleLoadedMetadata);

		return () => {
			video.removeEventListener("loadedmetadata", handleLoadedMetadata);
		};
	}, [videoRef]);

	useEffect(() => {
		if (resolvedSrc.data) {
			setHasError(false);
			return;
		}

		if (uploadProgress || resolvedSrc.isPending) {
			setHasError(false);
			return;
		}

		if (resolvedSrc.isSuccess) {
			setHasError(true);
		}
	}, [
		resolvedSrc.data,
		resolvedSrc.isPending,
		resolvedSrc.isSuccess,
		uploadProgress,
	]);

	useEffect(() => {
		if (!captionsSrc) {
			setCurrentCue("");
		}
	}, [captionsSrc]);

	useEffect(() => {
		const video = videoRef.current;
		if (!video || resolvedSrc.isPending) return;

		const handleLoadedData = () => {
			if (resolvedSrc.data?.url !== playbackToRestore.current?.sourceUrl) {
				signedSourceRefreshes.current.markLoaded();
			}
			if (isRefreshingInitialPlaybackSource) {
				const restore = playbackToRestore.current;
				if (
					restore &&
					resolvedSrc.data?.url !== restore.sourceUrl &&
					!video.seeking &&
					Math.abs(video.currentTime - restore.time) < 0.25
				) {
					finishPlaybackSourceRestore();
				}
				return;
			}
			setVideoLoaded(true);
			setHasError(false);
			if (!hasPlayedOnce) {
				setShowPlayButton(true);
			}
		};

		const handleCanPlay = () => {
			if (isRefreshingInitialPlaybackSource) {
				handleLoadedData();
				return;
			}
			setVideoLoaded(true);
			setHasError(false);
			if (!hasPlayedOnce) {
				setShowPlayButton(true);
			}
		};

		const handlePlay = () => {
			setHasPlayedOnce(true);
		};

		const refreshPlaybackSource = (
			sourceUrl: string,
			sourceType: ResolvedPlaybackSource["type"],
			keepPlayerVisible: boolean,
		) => {
			initialPlaybackSourceRetryPending.current = true;
			const snapshot = capturePlayback(video, playbackIntent.isPlaying());
			playbackToRestore.current = { ...snapshot, sourceUrl };
			replaceHeldTime(heldTime, video, snapshot.time);
			// A viewer who paused stays paused; the autoplay attribute would start
			// the new source on its own.
			if (keepPlayerVisible && !snapshot.wasPlaying) video.autoplay = false;
			setIsRefreshingInitialPlaybackSource(true);
			setHasError(false);
			if (!keepPlayerVisible) {
				setVideoLoaded(false);
				setShowPlayButton(false);
			}
			// The playlist route can sign the same URL again within a second, so a
			// retry that changes nothing moves on to the raw upload.
			const stopRetrying = () => {
				playbackToRestore.current = null;
				releaseHeldTime(heldTime);
				setIsRefreshingInitialPlaybackSource(false);
				if (
					shouldFallbackToRawPlaybackSource(
						sourceType,
						rawFallbackSrc,
						hasTriedRawFallback,
					)
				) {
					setHasTriedRawFallback(true);
					setPreferredSource("raw");
					setVideoLoaded(false);
					setHasError(false);
					setShowPlayButton(false);
					return;
				}
				setHasError(true);
			};
			void resolvedSrc
				.refetch()
				.then((result) => {
					if (
						!result.data ||
						result.data.url === playbackToRestore.current?.sourceUrl
					) {
						stopRetrying();
					}
				})
				.catch(stopRetrying)
				.finally(() => {
					initialPlaybackSourceRetryPending.current = false;
				});
		};

		const handleError = () => {
			if (initialPlaybackSourceRetryPending.current) return;
			const sourceUrl = resolvedSrc.data?.url;
			const sourceType = resolvedSrc.data?.type;
			// A signed URL refused after the page sat open has expired; signing it
			// again resumes where the viewer was.
			if (
				sourceUrl &&
				sourceType &&
				!video.currentSrc.startsWith("blob:") &&
				isSignedMediaUrl(sourceUrl) &&
				isMediaLoadError(video.error) &&
				sourceMayHaveExpired(sourceObtainedAt.current) &&
				signedSourceRefreshes.current.tryStart()
			) {
				refreshPlaybackSource(sourceUrl, sourceType, hasPlayedOnce);
				return;
			}
			// A server-rendered source never ran the client probe, so its failure
			// takes the path a failed probe would: playlist route, then raw.
			if (
				(!rawFallbackSrc || resolvedSrc.data?.fromServer) &&
				resolvedSrc.data?.fromInitialUrl &&
				sourceUrl &&
				!hasRetriedInitialPlaybackSource.current
			) {
				hasRetriedInitialPlaybackSource.current = true;
				refreshPlaybackSource(sourceUrl, "mp4", false);
				return;
			}
			if (
				shouldFallbackToRawPlaybackSource(
					resolvedSrc.data?.type,
					rawFallbackSrc,
					hasTriedRawFallback,
				)
			) {
				setHasTriedRawFallback(true);
				setPreferredSource("raw");
				setVideoLoaded(false);
				setHasError(false);
				setShowPlayButton(false);
				return;
			}

			playbackToRestore.current = null;
			releaseHeldTime(heldTime);
			setIsRefreshingInitialPlaybackSource(false);
			setHasError(true);
		};

		const cleanupCaptionTracks = bindCaptionTrackCueText(video, setCurrentCue);
		const playbackIntent = trackPlaybackIntent(video);
		const finishPlaybackSourceRestore = () => {
			const restore = playbackToRestore.current;
			if (!restore) return;
			playbackToRestore.current = null;
			setIsRefreshingInitialPlaybackSource(false);
			setVideoLoaded(true);
			setHasError(false);
			video.playbackRate = restore.playbackRate;
			if (restore.wasPlaying) void video.play().catch(() => undefined);
			releaseHeldTime(heldTime);
		};

		const handleLoadedMetadataWithTracks = () => {
			const restore = playbackToRestore.current;
			if (
				isRefreshingInitialPlaybackSource &&
				restore &&
				resolvedSrc.data?.url !== restore.sourceUrl
			) {
				const duration = video.duration;
				const time = Number.isFinite(duration)
					? Math.min(restore.time, Math.max(0, duration - 0.1))
					: restore.time;
				restore.time = time;
				if (time > 0) {
					try {
						video.currentTime = time;
						return;
					} catch {
						finishPlaybackSourceRestore();
						return;
					}
				}
				finishPlaybackSourceRestore();
				return;
			}
			if (isRefreshingInitialPlaybackSource) return;
			setVideoLoaded(true);
			setHasError(false);
			if (!hasPlayedOnce) {
				setShowPlayButton(true);
			}
		};
		const handleSeeked = () => {
			const restore = playbackToRestore.current;
			if (
				isRefreshingInitialPlaybackSource &&
				restore &&
				resolvedSrc.data?.url !== restore.sourceUrl
			) {
				finishPlaybackSourceRestore();
			}
		};

		// A pause once the new source starts loading is the viewer or another
		// player stopping this one, so the restore must not resume it; the
		// browser's own pause for a failed load arrives before that.
		const handleRestoreLoadStart = () => {
			const restore = playbackToRestore.current;
			if (restore && video.currentSrc !== restore.sourceUrl)
				restore.loadStarted = true;
		};
		const handleRestorePause = () => {
			const restore = playbackToRestore.current;
			if (restore?.loadStarted) restore.wasPlaying = false;
		};

		video.addEventListener("loadeddata", handleLoadedData);
		video.addEventListener("canplay", handleCanPlay);
		video.addEventListener("loadedmetadata", handleLoadedMetadataWithTracks);
		video.addEventListener("seeked", handleSeeked);
		video.addEventListener("play", handlePlay);
		video.addEventListener("error", handleError as EventListener);
		video.addEventListener("loadstart", handleRestoreLoadStart);
		video.addEventListener("pause", handleRestorePause);

		if (video.readyState === 4) {
			handleLoadedData();
		}

		return () => {
			video.removeEventListener("loadeddata", handleLoadedData);
			video.removeEventListener("canplay", handleCanPlay);
			video.removeEventListener("play", handlePlay);
			video.removeEventListener("error", handleError as EventListener);
			video.removeEventListener("seeked", handleSeeked);
			video.removeEventListener("loadstart", handleRestoreLoadStart);
			video.removeEventListener("pause", handleRestorePause);
			video.removeEventListener(
				"loadedmetadata",
				handleLoadedMetadataWithTracks,
			);
			cleanupCaptionTracks();
			playbackIntent.stop();
		};
	}, [
		hasPlayedOnce,
		hasTriedRawFallback,
		isRefreshingInitialPlaybackSource,
		rawFallbackSrc,
		resolvedSrc.data?.fromInitialUrl,
		resolvedSrc.data?.fromServer,
		resolvedSrc.data?.type,
		resolvedSrc.data?.url,
		resolvedSrc.refetch,
		resolvedSrc.isPending,
		videoRef.current,
	]);

	const isServerRenderedSource = Boolean(resolvedSrc.data?.fromServer);
	useEffect(() => {
		const video = videoRef.current;
		if (!video || !isServerRenderedSource) return;
		return replayMissedMediaEvents(video);
	}, [isServerRenderedSource, videoRef]);

	// The seek tooltip asks for a thumbnail on every render while the pointer is
	// over the bar (per animation frame). The capture snapshots the *displayed*
	// frame, so re-encoding is pure waste until the video has actually moved;
	// caching by currentTime (with a small tolerance while playing) bounds the
	// canvas + JPEG work to a few captures per second at most.
	const thumbnailCacheRef = useRef<{ time: number; url: string } | null>(null);
	const generateVideoFrameThumbnail = useCallback(
		(_time: number): string | undefined => {
			const video = videoRef.current;
			if (!video) return undefined;
			const cached = thumbnailCacheRef.current;
			if (cached && Math.abs(cached.time - video.currentTime) < 0.25) {
				return cached.url;
			}
			const url = captureVideoFrameDataUrl({ video });
			if (url) {
				thumbnailCacheRef.current = { time: video.currentTime, url };
			}
			return url;
		},
		[videoRef],
	);

	const isUploadFailed = uploadProgress?.status === "failed";
	const isUploadError = uploadProgress?.status === "error";
	const showUploadFailureOverlay =
		isUploadFailed ||
		(isUploadError && !resolvedSrc.data && !resolvedSrc.isPending);
	const canRetryUploadProcessing = canRetryFailedProcessing(
		uploadProgress,
		canRetryProcessing,
	);
	const uploadFailureMessage = getUploadFailureMessage(
		uploadProgress,
		canRetryProcessing,
	);

	const retryProcessing = useCallback(async () => {
		if (!canRetryUploadProcessing || isRetryingProcessing) {
			return;
		}

		setIsRetryingProcessing(true);

		try {
			const result = await retryVideoProcessing({ videoId });
			await queryClient.invalidateQueries({
				queryKey: ["getUploadProgress", videoId],
			});
			toast.success(
				result.status === "started"
					? "Video processing restarted."
					: "Video is still processing.",
			);
		} catch (error) {
			console.error("Failed to retry video processing", error);
			toast.error("Could not retry video processing.");
		} finally {
			setIsRetryingProcessing(false);
		}
	}, [canRetryUploadProcessing, isRetryingProcessing, queryClient, videoId]);

	const prevUploadProgress =
		useRef<typeof uploadProgressRaw>(uploadProgressRaw);
	useEffect(() => {
		if (
			shouldReloadPlaybackAfterUploadCompletes(
				prevUploadProgress.current,
				uploadProgressRaw,
			)
		) {
			setVideoLoaded(false);
			setHasError(false);
			void queryClient.invalidateQueries({
				queryKey: [
					"resolvedSrc",
					videoSrc,
					rawFallbackSrc,
					enableCrossOrigin,
					preferredSource,
				],
			});
			onUploadComplete?.();
		}
		prevUploadProgress.current = uploadProgressRaw;
	}, [
		enableCrossOrigin,
		onUploadComplete,
		preferredSource,
		queryClient,
		rawFallbackSrc,
		uploadProgressRaw,
		videoSrc,
	]);

	const showPreparingOverlay =
		!videoLoaded &&
		!uploadProgress &&
		!hasError &&
		(!resolvedSrc.isSuccess || Boolean(resolvedSrc.data));
	const showPlaybackResolutionError =
		hasError && !uploadProgress && !resolvedSrc.data && !resolvedSrc.isPending;
	const blockPlaybackControls =
		(!videoLoaded && hasActiveProgress) ||
		showUploadFailureOverlay ||
		showPlaybackResolutionError;

	return (
		<MediaPlayer
			onMouseEnter={() => setControlsVisible(true)}
			onMouseLeave={() => setControlsVisible(false)}
			onTouchStart={() => setControlsVisible(true)}
			onTouchEnd={() => setControlsVisible(false)}
			className={clsx(
				mediaPlayerClassName,
				"[&::-webkit-media-text-track-display]:!hidden",
			)}
			autoHide={!isMobile}
		>
			{trackUploadProgress && (
				<UploadProgressTracker
					videoId={videoId}
					onChange={setUploadProgressRaw}
				/>
			)}
			{showUploadFailureOverlay && (
				<PlayerStatus
					title={
						isUploadFailed ? "The upload did not finish" : "Processing failed"
					}
					line={
						isUploadFailed
							? uploadFailureMessage
							: canRetryUploadProcessing
								? "Something went wrong while preparing this aside. Try again."
								: "Something went wrong while preparing this aside. Ask the person who sent it to try again."
					}
					action={
						canRetryUploadProcessing ? (
							<button
								type="button"
								onClick={retryProcessing}
								disabled={isRetryingProcessing}
								className={playerStatusButtonClass}
							>
								{isRetryingProcessing ? "Retrying" : "Try again"}
							</button>
						) : undefined
					}
				/>
			)}
			{showPlaybackResolutionError && (
				<PlayerStatus
					title="This video is unavailable"
					line="It could not be loaded. Reload the page in a moment."
					action={
						<button
							type="button"
							onClick={() => window.location.reload()}
							className={playerStatusButtonClass}
						>
							Reload
						</button>
					}
				/>
			)}
			<div
				className={clsx(
					"flex absolute inset-0 z-10 rounded-2xl justify-center items-center bg-[var(--aside-green)] transition-opacity duration-300 overflow-visible",
					videoLoaded || !!uploadProgress || !showPreparingOverlay
						? "opacity-0 pointer-events-none"
						: "opacity-100",
				)}
			>
				<div
					aria-hidden
					className="size-10 rounded-full border-[3px] animate-spin border-[#C6F26E]/25 border-t-[var(--aside-lime)]"
				/>
			</div>
			{posterUrl ? (
				<VideoPoster
					src={posterUrl}
					visible={
						!hasPlayedOnce &&
						!showUploadFailureOverlay &&
						!showPlaybackResolutionError
					}
				/>
			) : (
				<VideoPreviewGif
					videoId={videoId}
					preload={
						!hasActiveUpload &&
						!hasPlayedOnce &&
						!showUploadFailureOverlay &&
						!showPlaybackResolutionError
					}
					visible={
						videoLoaded &&
						!hasPlayedOnce &&
						!showUploadFailureOverlay &&
						!showPlaybackResolutionError &&
						Boolean(resolvedSrc.data)
					}
				/>
			)}
			{resolvedSrc.data && (
				<MediaPlayerVideo
					src={iosLevelPatchedUrl ?? resolvedSrc.data.url}
					ref={videoRef}
					onLoadedData={() => {
						if (!isRefreshingInitialPlaybackSource) setVideoLoaded(true);
					}}
					onPlay={() => {
						setShowPlayButton(false);
						setHasPlayedOnce(true);
					}}
					crossOrigin={
						resolvedSrc.data.supportsCrossOrigin ? "anonymous" : undefined
					}
					className="object-contain rounded-2xl size-full"
					playsInline
					autoPlay={autoplay}
					muted={muted || undefined}
				>
					{captionsSrc && (
						<track
							key={captionsSrc}
							label="Original"
							kind="captions"
							srcLang="en"
							src={captionsSrc}
						/>
					)}
				</MediaPlayerVideo>
			)}
			{!videoLoaded && hasActiveProgress && !showUploadFailureOverlay && (
				<PlayerStatus
					title="Getting your aside ready"
					line={getProgressStatusLine(
						isProcessing
							? "processing"
							: isGeneratingThumbnail
								? "generating_thumbnail"
								: "uploading",
					)}
					progress={uploadProgress?.progress ?? 0}
				/>
			)}
			<AnimatePresence>
				{showPlayButton &&
					videoLoaded &&
					!hasPlayedOnce &&
					!showUploadFailureOverlay &&
					!showPlaybackResolutionError && (
						<motion.div
							whileHover={{ scale: 1.1 }}
							whileTap={{ scale: 0.9 }}
							initial={{ opacity: 0, y: 10 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, y: 10 }}
							transition={{ duration: 0.2 }}
							onClick={() => videoRef.current?.play()}
							className="player-brand-play flex absolute inset-0 z-10 justify-center items-center m-auto bg-[#C6F26E] text-[#0D2A1B] rounded-full transition-colors transform cursor-pointer hover:bg-[#b5e45a] size-12 xs:size-20 md:size-32"
						>
							<FontAwesomeIcon
								icon={faPlay}
								className="text-[#0D2A1B] size-4 xs:size-8 md:size-12"
							/>
						</motion.div>
					)}
			</AnimatePresence>
			{currentCue && toggleCaptions && (
				<div
					className={clsx(
						"absolute left-1/2 transform -translate-x-1/2 text-sm sm:text-xl z-40 pointer-events-none bg-[#0D2A1B]/90 text-[var(--aside-ink)] px-3 sm:px-4 py-1.5 sm:py-2 rounded-md text-center transition-all duration-300 ease-in-out",
						"max-w-[90%] sm:max-w-[480px] md:max-w-[600px]",
						controlsVisible || videoRef.current?.paused
							? "bottom-16 sm:bottom-24"
							: "bottom-3 sm:bottom-12",
					)}
				>
					{currentCue}
				</div>
			)}
			<MediaPlayerLoading />
			{!isUploading &&
				!isRefreshingInitialPlaybackSource &&
				!showUploadFailureOverlay &&
				!showPlaybackResolutionError && <MediaPlayerError />}
			<MediaPlayerVolumeIndicator />
			<MediaPlayerControls
				className={clsx(
					"flex-col items-start gap-1 px-4 pt-3 pb-2 bg-[var(--aside-green)] rounded-b-2xl [:fullscreen_&]:px-8 [:fullscreen_&]:pb-4",
				)}
				isUploadingOrFailed={blockPlaybackControls}
			>
				<MediaPlayerSeek
					fallbackDuration={playerDuration}
					tooltipThumbnailSrc={
						isMobile || !resolvedSrc.data?.supportsCrossOrigin
							? undefined
							: generateVideoFrameThumbnail
					}
				/>
				<div className="flex gap-1 items-center w-full">
					<div className="flex flex-1 gap-1 items-center">
						<MediaPlayerPlay className="size-11" />
						<MediaPlayerTime fallbackDuration={playerDuration} />
					</div>
					<div className="flex gap-1 items-center">
						<MediaPlayerPlaybackSpeed
							speeds={[0.75, 1, 1.25, 1.5, 2]}
							className="px-3 w-auto h-11 min-w-11 text-sm font-semibold"
						/>
						{!disableCaptions && (
							<MediaPlayerCaptions
								className="size-11"
								setToggleCaptions={setToggleCaptions}
								toggleCaptions={toggleCaptions}
							/>
						)}
						<MediaPlayerFullscreen className="size-11" />
					</div>
				</div>
			</MediaPlayerControls>
		</MediaPlayer>
	);
}
