import {
	describeRecordingCodecs,
	getMediaRecorderOptions,
	goToShareUrl,
	recordingVideoBitrate,
	selectRecordingPipelineFromSupport,
	shouldPreferStreamingUpload,
} from "@cap/recorder-core/recorder-utils";
import { describe, expect, it, vi } from "vitest";

describe("selectRecordingPipelineFromSupport", () => {
	it("prefers streaming webm when webm and mp4 are both supported and streaming is preferred", () => {
		const supportedTypes = new Set([
			"video/webm;codecs=vp9,opus",
			'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
		]);

		const pipeline = selectRecordingPipelineFromSupport(
			true,
			(candidate) => supportedTypes.has(candidate),
			{ preferStreamingUpload: true },
		);

		expect(pipeline).toEqual({
			mode: "streaming-webm",
			mimeType: "video/webm;codecs=vp9,opus",
			fileExtension: "webm",
			supportsProgressiveUpload: true,
		});
	});

	it("prefers buffered mp4 when streaming uploads are not preferred", () => {
		const supportedTypes = new Set([
			"video/webm;codecs=vp9,opus",
			'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
		]);

		const pipeline = selectRecordingPipelineFromSupport(
			true,
			(candidate) => supportedTypes.has(candidate),
			{ preferStreamingUpload: false },
		);

		expect(pipeline).toEqual({
			mode: "buffered-raw",
			mimeType: 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
			fileExtension: "mp4",
			supportsProgressiveUpload: false,
		});
	});

	it("falls back to buffered mp4 when webm is unavailable", () => {
		const supportedTypes = new Set(['video/mp4;codecs="avc1.42E01E"']);

		const pipeline = selectRecordingPipelineFromSupport(false, (candidate) =>
			supportedTypes.has(candidate),
		);

		expect(pipeline).toEqual({
			mode: "buffered-raw",
			mimeType: 'video/mp4;codecs="avc1.42E01E"',
			fileExtension: "mp4",
			supportsProgressiveUpload: false,
		});
	});

	it("falls back to buffered webm when streaming uploads are not preferred and mp4 is unavailable", () => {
		const supportedTypes = new Set(["video/webm;codecs=vp9,opus"]);

		const pipeline = selectRecordingPipelineFromSupport(
			true,
			(candidate) => supportedTypes.has(candidate),
			{ preferStreamingUpload: false },
		);

		expect(pipeline).toEqual({
			mode: "buffered-raw",
			mimeType: "video/webm;codecs=vp9,opus",
			fileExtension: "webm",
			supportsProgressiveUpload: false,
		});
	});

	it("uses streaming webm when mp4 is unavailable and streaming is preferred", () => {
		const supportedTypes = new Set(["video/webm;codecs=vp9,opus"]);

		const pipeline = selectRecordingPipelineFromSupport(
			true,
			(candidate) => supportedTypes.has(candidate),
			{ preferStreamingUpload: true },
		);

		expect(pipeline).toEqual({
			mode: "streaming-webm",
			mimeType: "video/webm;codecs=vp9,opus",
			fileExtension: "webm",
			supportsProgressiveUpload: true,
		});
	});

	it("returns null when no supported recorder mime type is available", () => {
		expect(selectRecordingPipelineFromSupport(true, () => false)).toBeNull();
	});
});

describe("describeRecordingCodecs", () => {
	it("reads vp9 and opus from a webm mime type with audio", () => {
		expect(describeRecordingCodecs("video/webm;codecs=vp9,opus", true)).toEqual(
			{ videoCodec: "vp9", audioCodec: "opus" },
		);
	});

	it("reports vp8 when the recorder negotiated vp8, not vp9", () => {
		expect(describeRecordingCodecs("video/webm;codecs=vp8,opus", true)).toEqual(
			{ videoCodec: "vp8", audioCodec: "opus" },
		);
	});

	it("reads h264 and aac from a quoted mp4 codecs string", () => {
		expect(
			describeRecordingCodecs('video/mp4;codecs="avc1.42E01E,mp4a.40.2"', true),
		).toEqual({ videoCodec: "h264", audioCodec: "aac" });
	});

	it("omits the audio codec when the recording has no audio", () => {
		expect(describeRecordingCodecs("video/webm;codecs=vp9", false)).toEqual({
			videoCodec: "vp9",
			audioCodec: undefined,
		});
	});

	it("falls back to container defaults for a bare mime type", () => {
		expect(describeRecordingCodecs("video/webm", true)).toEqual({
			videoCodec: "vp8",
			audioCodec: "opus",
		});
		expect(describeRecordingCodecs("video/mp4", true)).toEqual({
			videoCodec: "h264",
			audioCodec: "aac",
		});
	});
});

describe("shouldPreferStreamingUpload", () => {
	it("enables streaming uploads for chromium-like browsers", () => {
		expect(
			shouldPreferStreamingUpload({
				userAgent:
					"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
			}),
		).toBe(true);
	});

	it("disables streaming uploads for safari and firefox", () => {
		expect(
			shouldPreferStreamingUpload({
				userAgent:
					"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
			}),
		).toBe(false);
		expect(
			shouldPreferStreamingUpload({
				userAgent:
					"Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0",
			}),
		).toBe(false);
	});
});

describe("goToShareUrl", () => {
	it("navigates the current tab to the share url", () => {
		const assign = vi.fn();
		vi.stubGlobal("window", { location: { assign } });

		expect(goToShareUrl("https://aside.example/s/test-video")).toBe(true);
		expect(assign).toHaveBeenCalledWith("https://aside.example/s/test-video");

		vi.unstubAllGlobals();
	});

	it("does not navigate when the share url is missing", () => {
		expect(goToShareUrl(null)).toBe(false);
		expect(goToShareUrl(undefined)).toBe(false);
		expect(goToShareUrl("")).toBe(false);
	});
});

describe("recordingVideoBitrate", () => {
	it("is about 8 Mbps at 1080p and 16 Mbps at 4K", () => {
		expect(recordingVideoBitrate(1920, 1080)).toBe(8_000_000);
		expect(recordingVideoBitrate(3840, 2160)).toBe(16_000_000);
	});

	it("scales between and clamps at both ends", () => {
		const retina = recordingVideoBitrate(3024, 1964);
		expect(retina).toBeGreaterThan(8_000_000);
		expect(retina).toBeLessThan(16_000_000);
		expect(recordingVideoBitrate(7680, 4320)).toBe(16_000_000);
		expect(recordingVideoBitrate(320, 240)).toBe(2_500_000);
		expect(recordingVideoBitrate(undefined, undefined)).toBe(8_000_000);
	});

	it("is passed to MediaRecorder only when dimensions are given", () => {
		expect(
			getMediaRecorderOptions("video/webm", { width: 3840, height: 2160 })
				.videoBitsPerSecond,
		).toBe(16_000_000);
		expect(getMediaRecorderOptions("video/webm").videoBitsPerSecond).toBe(
			undefined,
		);
	});
});
