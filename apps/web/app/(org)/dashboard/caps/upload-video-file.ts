"use client";

import type { Folder, Organisation, Video } from "@cap/web-domain";
import { toast } from "sonner";
import { getVideoCapStatus } from "@/actions/aside/video-cap";
import { createVideoForServerProcessing } from "@/actions/video/create-for-processing";
import { triggerVideoProcessing } from "@/actions/video/trigger-processing";
import { EffectRuntime } from "@/lib/EffectRuntime";
import { withRpc } from "@/lib/Rpcs";
import { uploadWithTarget } from "@/utils/upload-target";
import { sendProgressUpdate } from "./components/sendProgressUpdate";
import type { UploadStatus } from "./UploadingContext";

export const isSupportedVideoFile = (file: Pick<File, "name" | "type">) =>
	file.type.startsWith("video/") ||
	/\.(mov|mp4|avi|mkv|webm|m4v)$/i.test(file.name);

async function deleteFailedUpload(videoId: Video.VideoId) {
	try {
		await EffectRuntime.runPromise(withRpc((rpc) => rpc.VideoDelete(videoId)));
	} catch (error) {
		console.error("Failed to delete failed upload", error);
	}
}

export async function uploadVideoFile({
	file,
	folderId,
	orgId,
	setUploadStatus,
	onCapReached,
}: {
	file: File;
	folderId?: Folder.FolderId;
	orgId: Organisation.OrganisationId;
	setUploadStatus: (state: UploadStatus | undefined) => void;
	onCapReached?: () => void;
}) {
	if (!isSupportedVideoFile(file)) {
		toast.error("Choose a video file.");
		return false;
	}

	try {
		if ((await getVideoCapStatus()).full) {
			if (onCapReached) onCapReached();
			else toast.error("Your library is full. Delete an aside to make room.");
			return false;
		}
	} catch {
		// The server checks again when the video is created.
	}

	try {
		setUploadStatus({ status: "parsing" });

		let duration: number | undefined;
		let resolution: string | undefined;

		try {
			const parser = await import("@remotion/media-parser");
			const metadata = await parser.parseMedia({
				src: file,
				fields: { durationInSeconds: true, dimensions: true },
			});
			duration = metadata.durationInSeconds
				? Math.round(metadata.durationInSeconds)
				: undefined;
			resolution = metadata.dimensions
				? `${metadata.dimensions.width}x${metadata.dimensions.height}`
				: undefined;
		} catch (parseError) {
			console.warn("Could not read video metadata:", parseError);
		}

		setUploadStatus({ status: "creating" });
		const videoData = await createVideoForServerProcessing({
			duration,
			resolution,
			folderId,
			orgId,
		});
		const uploadId = videoData.id;

		setUploadStatus({
			status: "uploadingVideo",
			capId: uploadId,
			progress: 0,
			thumbnailUrl: undefined,
		});

		let uploaded = 0;
		let total = 0;
		try {
			await uploadWithTarget({
				target: videoData.uploadTarget,
				body: file,
				fileName: file.name || "upload.mp4",
				onProgress: ({ loaded, total: size }) => {
					uploaded = loaded;
					total = size;
					setUploadStatus({
						status: "uploadingVideo",
						capId: uploadId,
						progress: (loaded / size) * 100,
						thumbnailUrl: undefined,
					});
				},
			});
		} catch (uploadError) {
			if (total === 0 || uploaded < total) {
				await deleteFailedUpload(uploadId);
				throw uploadError;
			}
			console.warn(
				"Upload request failed after all bytes were sent:",
				uploadError,
			);
		}

		const finalTotal = total || file.size || 1;
		await sendProgressUpdate(uploadId, finalTotal, finalTotal);

		setUploadStatus({ status: "serverProcessing", capId: uploadId });

		try {
			await triggerVideoProcessing({
				videoId: uploadId,
				rawFileKey: videoData.rawFileKey,
				bucketId: videoData.bucketId,
			});
		} catch (triggerError) {
			console.error("Failed to start processing:", triggerError);
			toast.error("Could not start processing. Try again.");
			setUploadStatus(undefined);
			return false;
		}

		setUploadStatus(undefined);
		toast.success("Uploaded. Processing continues in the background.");
		return true;
	} catch (error) {
		console.error("Video upload failed", error);
		toast.error("Upload failed. Try again.");
	}

	setUploadStatus(undefined);
	return false;
}
