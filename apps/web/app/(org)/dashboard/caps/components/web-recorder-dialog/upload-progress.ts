import type { ChunkUploadState } from "@cap/recorder-core/recorder-types";

export const getUploadPercent = (chunks: ChunkUploadState[]) => {
	if (chunks.length === 0) return null;
	const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.sizeBytes, 0);
	if (totalBytes <= 0) {
		const done = chunks.filter((chunk) => chunk.status === "complete").length;
		return Math.round((done / chunks.length) * 100);
	}
	const uploadedBytes = chunks.reduce(
		(sum, chunk) =>
			sum +
			(chunk.status === "complete" ? chunk.sizeBytes : chunk.uploadedBytes),
		0,
	);
	return Math.max(
		0,
		Math.min(100, Math.round((uploadedBytes / totalBytes) * 100)),
	);
};
