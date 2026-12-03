import type { Metadata } from "next";
import { PRODUCT_NAME } from "@/lib/brand";

export const buildVideoOgImageUrl = ({
	videoId,
	webUrl,
	thumbnailVersion,
}: {
	videoId: string;
	webUrl: string;
	thumbnailVersion?: string | null;
}) => {
	const url = new URL("/api/video/og", webUrl);
	url.searchParams.set("videoId", videoId);
	if (thumbnailVersion) url.searchParams.set("v", thumbnailVersion);
	return url.toString();
};

export const buildShareVideoMetadata = ({
	videoId,
	name,
	webUrl,
	thumbnailVersion,
}: {
	videoId: string;
	name: string;
	webUrl: string;
	thumbnailVersion?: string | null;
}): Metadata => {
	const shareUrl = new URL(`/s/${videoId}`, webUrl).toString();
	const ogImage = {
		url: buildVideoOgImageUrl({ videoId, webUrl, thumbnailVersion }),
		width: 1200,
		height: 630,
		type: "image/png",
	};
	const description = `Watch this video on ${PRODUCT_NAME}`;

	return {
		title: name,
		description,
		alternates: { canonical: shareUrl },
		openGraph: {
			type: "video.other",
			url: shareUrl,
			siteName: PRODUCT_NAME,
			title: name,
			description,
			images: [ogImage],
		},
		twitter: {
			card: "summary_large_image",
			title: name,
			description,
			images: [ogImage.url],
		},
	};
};
