"use server";

import { db } from "@cap/database";
import { videoCapStatus } from "@cap/database/aside-limits";
import { getCurrentUser } from "@cap/database/auth/session";
import { nanoId } from "@cap/database/helpers";
import { folders, videos, videoUploads } from "@cap/database/schema";
import { getNewVideoPublic } from "@cap/database/video-sharing-default";
import { Storage as StorageService } from "@cap/web-backend";
import {
	type Folder,
	type Organisation,
	type Storage,
	Video,
} from "@cap/web-domain";
import { and, eq, isNull } from "drizzle-orm";
import { Option } from "effect";
import { revalidatePath } from "next/cache";
import { requireOrganizationAccess } from "@/actions/organization/authorization";
import { runPromise } from "@/lib/server";

export interface CreateForProcessingResult {
	id: Video.VideoId;
	rawFileKey: string;
	bucketId: string | null;
	uploadTarget: Storage.UploadTarget;
}

export async function createVideoForServerProcessing({
	duration,
	resolution,
	folderId,
	orgId,
}: {
	duration?: number;
	resolution?: string;
	folderId?: Folder.FolderId;
	orgId: Organisation.OrganisationId;
}): Promise<CreateForProcessingResult> {
	const user = await getCurrentUser();
	if (!user) throw new Error("Unauthorized");

	await requireOrganizationAccess(user.id, orgId);
	// The library stops people at the cap first; this is the backstop.
	if ((await videoCapStatus(user.id)).full) {
		throw new Error("Your library is full. Delete an aside to make room.");
	}
	if (folderId) {
		const [folder] = await db()
			.select({ id: folders.id })
			.from(folders)
			.where(
				and(
					eq(folders.id, folderId),
					eq(folders.organizationId, orgId),
					eq(folders.createdById, user.id),
					isNull(folders.spaceId),
				),
			);
		if (!folder) throw new Error("Folder not found");
	}

	const videoId = Video.VideoId.make(nanoId());

	const date = new Date();
	const formattedDate = `${date.getDate()} ${date.toLocaleString("default", {
		month: "long",
	})} ${date.getFullYear()}`;

	const rawFileKey = `${user.id}/${videoId}/raw-upload.mp4`;
	const videoTitle = `Upload - ${formattedDate}`;

	const uploadResult = await StorageService.createUploadTargetForUser(
		user.id,
		rawFileKey,
		{
			contentType: "video/mp4",
			videoTitle,
			method: "put",
			fields: {
				"x-amz-meta-userid": user.id,
				"x-amz-meta-duration": duration?.toString() ?? "",
				"x-amz-meta-resolution": resolution ?? "",
			},
		},
		orgId,
	).pipe(runPromise);

	await db().transaction(async (tx) => {
		await tx.insert(videos).values({
			id: videoId,
			name: videoTitle,
			ownerId: user.id,
			orgId,
			source: { type: "webMP4" as const },
			bucket: Option.getOrNull(uploadResult.bucketId),
			storageIntegrationId: Option.getOrNull(uploadResult.storageIntegrationId),
			public: await getNewVideoPublic(orgId),
			...(folderId ? { folderId } : {}),
		});

		await tx.insert(videoUploads).values({
			videoId,
			mode: "singlepart",
			phase: "uploading",
			processingProgress: 0,
			rawFileKey,
		});
	});

	revalidatePath("/dashboard/caps");

	return {
		id: videoId,
		rawFileKey,
		bucketId: Option.getOrNull(uploadResult.bucketId),
		uploadTarget: uploadResult.upload,
	};
}
