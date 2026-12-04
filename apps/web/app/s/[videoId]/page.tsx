import { db } from "@cap/database";
import { nanoIdLength } from "@cap/database/helpers";
import { users, videos, videoUploads } from "@cap/database/schema";
import { buildEnv } from "@cap/env";
import { ImageUploads, provideOptionalAuth, Videos } from "@cap/web-backend";
import { getCustomThumbnailVersion } from "@cap/web-backend/src/Storage/custom-thumbnail";
import { VideosPolicy } from "@cap/web-backend/src/Videos/VideosPolicy";
import type { Policy, Video } from "@cap/web-domain";
import { eq, sql } from "drizzle-orm";
import { Effect, Option } from "effect";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { getVideoSharing } from "@/actions/videos/sharing";
import { getUser } from "@/app/utils/auth";
import { SourceNotice } from "@/components/SourceNotice";
import { PRODUCT_NAME } from "@/lib/brand";
import { createNotification } from "@/lib/Notification";
import * as EffectRuntime from "@/lib/server";
import { getSharePlaybackSource } from "@/lib/share-playback";
import { buildShareVideoMetadata } from "@/lib/share-video-metadata";
import { summarizeSharing } from "@/lib/sharing-state";
import { transcribeVideo } from "@/lib/transcribe";
import { isBatchTranscriptionConfigured } from "@/lib/transcription-config";
import { areViewerDownloadsEnabled } from "@/lib/video-download-permissions";
import { withoutCreatorClient } from "@/lib/viewer-video-metadata";
import { LinkExpiredState, NoAccessState } from "./_components/AccessStates";
import { ShareHeader } from "./_components/ShareHeader";
import { Share } from "./Share";
import type { VideoData } from "./types";

const VIEW_NOTIFICATION_DELAY_MS = 2 * 60 * 1000;

const getOwner = async (videoId: Video.VideoId) => {
	const [row] = await db()
		.select({ name: users.name, image: users.image, email: users.email })
		.from(videos)
		.innerJoin(users, eq(videos.ownerId, users.id))
		.where(eq(videos.id, videoId))
		.limit(1);
	const ownerImageKey = row?.image ?? null;
	const image = ownerImageKey
		? await Effect.gen(function* () {
				const imageUploads = yield* ImageUploads;
				return yield* imageUploads.resolveImageUrl(ownerImageKey);
			}).pipe(EffectRuntime.runPromise)
		: null;
	return {
		name: row?.name?.trim().split(/\s+/)[0] || null,
		email: row?.email ?? null,
		image,
	};
};

const renderPolicyDenied = (videoId: Video.VideoId, reason?: string) =>
	Effect.promise(() => getOwner(videoId)).pipe(
		Effect.map((owner) =>
			reason === "link_expired" ? (
				<LinkExpiredState
					key={videoId}
					ownerName={owner.name}
					ownerEmail={owner.email}
					ownerImage={owner.image}
				/>
			) : (
				<NoAccessState
					key={videoId}
					videoId={videoId}
					ownerName={owner.name}
					ownerEmail={owner.email}
					ownerImage={owner.image}
				/>
			),
		),
	);

const getShareVideoPageCatchers = (videoId: Video.VideoId) => ({
	PolicyDenied: (e: Policy.PolicyDeniedError) =>
		renderPolicyDenied(videoId, e.reason),
	NoSuchElementException: () => Effect.sync(() => notFound()),
});

export async function generateMetadata(
	props: PageProps<"/s/[videoId]">,
): Promise<Metadata> {
	const params = await props.params;
	const videoId = params.videoId as Video.VideoId;
	const webUrl = buildEnv.NEXT_PUBLIC_WEB_URL;

	return Effect.flatMap(Videos, (v) => v.getByIdForViewing(videoId)).pipe(
		Effect.map(
			Option.match({
				onNone: () => notFound(),
				onSome: ([video]) =>
					({
						...buildShareVideoMetadata({
							videoId,
							name: video.name,
							webUrl,
							thumbnailVersion: getCustomThumbnailVersion(
								Option.getOrNull(video.metadata),
							),
						}),
						robots: "noindex, nofollow",
					}) satisfies Metadata,
			}),
		),
		Effect.catchTags({
			PolicyDenied: () =>
				Effect.succeed({
					title: { absolute: PRODUCT_NAME },
					robots: "noindex, nofollow",
				} satisfies Metadata),
		}),
		provideOptionalAuth,
		EffectRuntime.runPromise,
	);
}

export default async function ShareVideoPage(props: PageProps<"/s/[videoId]">) {
	const params = await props.params;
	const videoId = params.videoId as Video.VideoId;

	if (videoId.length !== nanoIdLength) notFound();

	return Effect.gen(function* () {
		const videosPolicy = yield* VideosPolicy;
		const [row] = yield* Effect.promise(() =>
			db()
				.select({
					video: videos,
					owner: users,
					hasActiveUpload:
						sql`${videoUploads.videoId} IS NOT NULL AND ${videos.isScreenshot} = false`.mapWith(
							Boolean,
						),
				})
				.from(videos)
				.innerJoin(users, eq(videos.ownerId, users.id))
				.leftJoin(videoUploads, eq(videos.id, videoUploads.videoId))
				.where(eq(videos.id, videoId)),
		);

		if (row) {
			yield* videosPolicy.canViewLoaded(
				row.video,
				Option.fromNullable(row.video.password),
			);
		}

		return Option.fromNullable(row);
	}).pipe(
		Effect.flatten,
		Effect.map((row) => (
			<div key={videoId} className="flex overflow-x-clip flex-col flex-1">
				<AuthorizedContent row={row} />
			</div>
		)),
		Effect.catchTags(getShareVideoPageCatchers(videoId)),
		provideOptionalAuth,
		EffectRuntime.runPromise,
	);
}

type VideoRow = {
	video: typeof videos.$inferSelect;
	owner: typeof users.$inferSelect;
	hasActiveUpload: boolean;
};

async function AuthorizedContent({
	row,
}: {
	row: VideoRow;
}): Promise<JSX.Element> {
	const {
		password: _password,
		ownerId: _ownerId,
		folderId: _folderId,
		archivedAt: _archivedAt,
		settings: videoSettings,
		...rawVideo
	} = row.video;
	const video = withoutCreatorClient(rawVideo);
	const { owner, hasActiveUpload } = row;
	const videoId = video.id;
	const user = await getUser();
	const viewerIsOwner = user?.id === owner.id;

	if (
		user &&
		!viewerIsOwner &&
		!hasActiveUpload &&
		Date.now() - video.updatedAt.getTime() >= VIEW_NOTIFICATION_DELAY_MS
	) {
		createNotification({
			type: "view",
			videoId,
			authorId: user.id,
		}).catch((error) => {
			console.warn("Failed to record view:", error);
		});
	}

	if (
		isBatchTranscriptionConfigured() &&
		!hasActiveUpload &&
		!video.transcriptionStatus
	) {
		transcribeVideo(videoId, owner.id).catch((error) => {
			console.error(
				`[ShareVideoPage] Error transcribing video ${videoId}:`,
				error,
			);
		});
	}

	const isMp4 =
		video.source.type === "desktopMP4" || video.source.type === "webMP4";
	const initialPlaybackUrl =
		!hasActiveUpload && isMp4
			? getSharePlaybackSource({ ...video, owner }).then(
					(source) => source?.url ?? null,
				)
			: undefined;

	const ownerImage = await Effect.gen(function* () {
		const imageUploads = yield* ImageUploads;
		return owner.image
			? yield* imageUploads.resolveImageUrl(owner.image)
			: null;
	}).pipe(EffectRuntime.runPromise);

	const canDownload =
		!hasActiveUpload && isMp4 && areViewerDownloadsEnabled(videoSettings);

	const data: VideoData = {
		id: video.id,
		name: video.name,
		createdAt: video.metadata?.customCreatedAt
			? new Date(video.metadata.customCreatedAt)
			: video.createdAt,
		metadata: video.metadata,
		public: video.public,
		source: video.source,
		width: video.width,
		height: video.height,
		duration: video.duration,
		transcriptionStatus: video.transcriptionStatus,
		skipProcessing: video.skipProcessing,
		jobStatus: video.jobStatus,
		hasActiveUpload,
		owner: { id: owner.id, name: owner.name, image: ownerImage },
	};

	const sharing = viewerIsOwner
		? summarizeSharing(await getVideoSharing(videoId))
		: null;

	// Wider than the 1280px shell, so the video gets YouTube-like width.
	return (
		<div className="flex flex-col flex-1 mx-auto w-full max-w-[1800px]">
			<Share
				header={
					<ShareHeader
						data={data}
						canDownload={canDownload}
						sharing={sharing}
					/>
				}
				data={data}
				initialPlaybackUrl={initialPlaybackUrl}
				viewerId={user?.id ?? null}
			/>
			<SourceNotice className="px-4 py-6 sm:px-12 text-[#5D6B60]" />
		</div>
	);
}
