import { db } from "@cap/database";
import { videoCapStatus } from "@cap/database/aside-limits";
import { getCurrentUser } from "@cap/database/auth/session";
import {
	comments,
	folders,
	notifications,
	organizations,
	sharedVideos,
	users,
	videos,
	videoUploads,
	videoViewerGrants,
} from "@cap/database/schema";
import { Video } from "@cap/web-domain";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { seedThumbnailUrls } from "@/lib/seeded-thumbnails";
import { AsideLibrary, type LibraryVideo } from "./AsideLibrary";

// The library lists every aside on one page. Two people use this app, so a
// few hundred rows is the realistic ceiling; past that the oldest are cut.
const MAX_ROWS = 300;
const MAX_QUERY_LENGTH = 80;

const escapeLike = (value: string) => value.replace(/[!%_]/g, (m) => `!${m}`);

const firstParam = (value: string | string[] | undefined) =>
	(Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export async function AsideLibraryView({
	searchParams,
}: {
	searchParams: Record<string, string | string[] | undefined>;
}) {
	const user = await getCurrentUser();
	if (!user || !user.id) redirect("/login");

	const orgId = user.activeOrganizationId;
	const query = firstParam(searchParams.q)
		.replace(/\s+/g, " ")
		.slice(0, MAX_QUERY_LENGTH);
	const folderParam = firstParam(searchParams.folder);

	const ownVideos = and(
		eq(videos.ownerId, user.id),
		eq(videos.orgId, orgId),
		isNull(videos.archivedAt),
	);

	const [videoCap, folderRows, [totals], [latest]] = await Promise.all([
		videoCapStatus(user.id),
		db()
			.select({
				id: folders.id,
				name: folders.name,
				count:
					sql<number>`(SELECT COUNT(*) FROM videos WHERE videos.folderId = folders.id AND videos.archivedAt IS NULL)`.mapWith(
						Number,
					),
			})
			.from(folders)
			.where(
				and(
					eq(folders.organizationId, orgId),
					eq(folders.createdById, user.id),
					isNull(folders.parentId),
					isNull(folders.spaceId),
				),
			)
			.orderBy(folders.name),
		db()
			.select({ count: sql<number>`count(*)`.mapWith(Number) })
			.from(videos)
			.where(ownVideos),
		db()
			.select({ id: videos.id })
			.from(videos)
			.where(ownVideos)
			.orderBy(desc(videos.effectiveCreatedAt), desc(videos.id))
			.limit(1),
	]);

	const activeFolder = folderRows.find((folder) => folder.id === folderParam);

	const listed = await db()
		.select({
			id: videos.id,
			name: videos.name,
			createdAt: videos.effectiveCreatedAt,
			uploadedAt: videos.createdAt,
			duration: videos.duration,
			public: videos.public,
			settings: videos.settings,
			isScreenshot: videos.isScreenshot,
			hasActiveUpload:
				sql`${videoUploads.videoId} IS NOT NULL AND ${videos.isScreenshot} = false`.mapWith(
					Boolean,
				),
			comments:
				sql<number>`(SELECT COUNT(*) FROM ${comments} WHERE ${comments.videoId} = ${videos.id} AND ${comments.type} = 'text')`.mapWith(
					Number,
				),
		})
		.from(videos)
		.leftJoin(videoUploads, eq(videos.id, videoUploads.videoId))
		.where(
			and(
				ownVideos,
				activeFolder ? eq(videos.folderId, activeFolder.id) : undefined,
				query
					? sql`${videos.name} LIKE ${`%${escapeLike(query)}%`} ESCAPE '!'`
					: undefined,
			),
		)
		.orderBy(desc(videos.effectiveCreatedAt), desc(videos.id))
		.limit(MAX_ROWS);

	const latestId = latest?.id ?? null;
	const ids = [
		...new Set([
			...listed.map((video) => video.id),
			...(latestId ? [latestId] : []),
		]),
	];

	const latestRow =
		latestId && !listed.some((video) => video.id === latestId)
			? (
					await db()
						.select({
							id: videos.id,
							name: videos.name,
							createdAt: videos.effectiveCreatedAt,
							uploadedAt: videos.createdAt,
							duration: videos.duration,
							public: videos.public,
							settings: videos.settings,
							isScreenshot: videos.isScreenshot,
							hasActiveUpload:
								sql`${videoUploads.videoId} IS NOT NULL AND ${videos.isScreenshot} = false`.mapWith(
									Boolean,
								),
							comments:
								sql<number>`(SELECT COUNT(*) FROM ${comments} WHERE ${comments.videoId} = ${videos.id} AND ${comments.type} = 'text')`.mapWith(
									Number,
								),
						})
						.from(videos)
						.leftJoin(videoUploads, eq(videos.id, videoUploads.videoId))
						.where(eq(videos.id, latestId))
						.limit(1)
				)[0]
			: undefined;

	const [grantRows, openRows, teamRows] =
		ids.length === 0
			? [[], [], []]
			: await Promise.all([
					db()
						.select({
							videoId: videoViewerGrants.videoId,
							email: videoViewerGrants.email,
							createdAt: videoViewerGrants.createdAt,
							name: users.name,
						})
						.from(videoViewerGrants)
						.leftJoin(users, eq(users.email, videoViewerGrants.email))
						.where(
							and(
								inArray(videoViewerGrants.videoId, ids),
								isNull(videoViewerGrants.revokedAt),
							),
						)
						.orderBy(videoViewerGrants.createdAt),
					db()
						.select({
							videoId: notifications.videoId,
							type: notifications.type,
							createdAt: notifications.createdAt,
							viewerName: users.name,
							viewerEmail: users.email,
						})
						.from(notifications)
						.leftJoin(
							users,
							sql`${users.id} = JSON_UNQUOTE(JSON_EXTRACT(${notifications.data}, '$.authorId'))`,
						)
						.where(
							and(
								eq(notifications.recipientId, user.id),
								inArray(notifications.type, ["view", "anon_view"]),
								inArray(notifications.videoId, ids),
							),
						)
						.orderBy(notifications.createdAt),
					db()
						.select({
							videoId: sharedVideos.videoId,
							name: organizations.name,
						})
						.from(sharedVideos)
						.innerJoin(
							organizations,
							eq(sharedVideos.organizationId, organizations.id),
						)
						.where(inArray(sharedVideos.videoId, ids)),
				]);

	const nameFromEmail = (email: string) => email.split("@")[0] ?? email;

	const toLibraryVideo = (row: (typeof listed)[number]): LibraryVideo => {
		const grants = grantRows.filter((grant) => grant.videoId === row.id);
		const opens = openRows.filter((open) => open.videoId === row.id);
		const team = teamRows.find((share) => share.videoId === row.id);
		const named = opens.filter((open) => open.type === "view");
		const expiresAt = row.settings?.linkExpiresAt ?? null;
		return {
			id: Video.VideoId.make(row.id),
			name: row.name,
			createdAt: (row.createdAt ?? row.uploadedAt).toISOString(),
			duration: row.duration,
			isScreenshot: row.isScreenshot,
			hasActiveUpload: row.hasActiveUpload,
			isPublic: row.public,
			expiresAt,
			comments: row.comments,
			recipients: grants.map(
				(grant) => grant.name || nameFromEmail(grant.email),
			),
			sentAt: grants[0]?.createdAt.toISOString() ?? null,
			teamName: team?.name ?? null,
			openedBy: [
				...new Set(
					named.map(
						(open) =>
							open.viewerName ||
							(open.viewerEmail ? nameFromEmail(open.viewerEmail) : "Someone"),
					),
				),
			],
			anonymousOpens: opens.filter((open) => open.type === "anon_view").length,
			firstOpenedAt: opens[0]?.createdAt.toISOString() ?? null,
		};
	};

	const videosOut = listed.map(toLibraryVideo);
	const latestOut = latestId
		? (videosOut.find((video) => video.id === latestId) ??
			(latestRow ? toLibraryVideo(latestRow) : null))
		: null;

	const thumbnails = seedThumbnailUrls(
		user,
		[
			...videosOut,
			...(latestOut && !videosOut.includes(latestOut) ? [latestOut] : []),
		]
			.filter((video) => !video.hasActiveUpload)
			.map((video) => video.id),
	);

	return (
		<AsideLibrary
			videos={videosOut}
			latest={latestOut}
			totalCount={totals?.count ?? 0}
			videoCap={{ used: videoCap.used, limit: videoCap.limit }}
			folders={folderRows}
			activeFolderId={activeFolder?.id ?? null}
			query={query}
			thumbnails={thumbnails}
		/>
	);
}
