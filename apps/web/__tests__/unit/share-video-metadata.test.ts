import { describe, expect, it } from "vitest";
import { buildShareVideoMetadata } from "@/lib/share-video-metadata";

describe("share video metadata", () => {
	const base = {
		videoId: "vid123",
		name: "Demo",
		webUrl: "https://aside.test",
	};

	it("versions the preview image", () => {
		const metadata = buildShareVideoMetadata({
			...base,
			thumbnailVersion: "lz9k2a",
		});
		expect(metadata.openGraph?.images).toEqual([
			{
				url: "https://aside.test/api/video/og?videoId=vid123&v=lz9k2a",
				width: 1200,
				height: 630,
				type: "image/png",
			},
		]);
		expect(metadata.twitter?.images).toEqual([
			"https://aside.test/api/video/og?videoId=vid123&v=lz9k2a",
		]);
	});

	it("titles the page with the video name and the product", () => {
		expect(buildShareVideoMetadata(base).title).toBe("Demo");
	});
});
