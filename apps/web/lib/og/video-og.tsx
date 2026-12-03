import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { loadOgFonts, OG_DISPLAY } from "@/lib/og/fonts";
import {
	Body,
	Headline,
	OG_GREEN,
	OG_HEIGHT,
	OG_INK,
	OG_LIME,
	OG_SOFT,
	OG_WIDTH,
	OgCanvas,
	Wordmark,
} from "@/lib/og/template";
import {
	coverRect,
	loadOgThumbnail,
	type OgThumbnail,
} from "@/lib/og/thumbnail";

export type VideoOgData = {
	title: string;
	ownerName?: string;
	duration?: number;
	screenshotUrl?: string;
};

export type VideoOgVariant =
	| { kind: "video"; video: VideoOgData }
	| { kind: "locked" }
	| { kind: "expired" }
	| { kind: "not-found" };

const VIDEO_OG_HEADERS = {
	"Cache-Control":
		"public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
	"X-Robots-Tag": "noindex",
};

export const formatDuration = (seconds: number) => {
	const total = Math.max(0, Math.round(seconds));
	const mins = Math.floor(total / 60);
	const secs = total % 60;
	if (mins >= 60) {
		const hours = Math.floor(mins / 60);
		return `${hours}:${String(mins % 60).padStart(2, "0")}:${String(
			secs,
		).padStart(2, "0")}`;
	}
	return `${mins}:${String(secs).padStart(2, "0")}`;
};

let grainPromise: Promise<string> | null = null;

const loadGrain = () => {
	grainPromise ??= readFile(
		path.join(process.cwd(), "public", "brand", "grain.png"),
	)
		.then((data) => `data:image/png;base64,${data.toString("base64")}`)
		.catch((error) => {
			grainPromise = null;
			throw error;
		});
	return grainPromise;
};

const THUMB_W = 600;
const THUMB_H = Math.round((THUMB_W * 10) / 16);
const FACE = 132;

const PlayButton = ({ size }: { size: number }) => (
	<div
		style={{
			display: "flex",
			width: size,
			height: size,
			borderRadius: 9999,
			background: OG_LIME,
			alignItems: "center",
			justifyContent: "center",
		}}
	>
		<svg
			role="img"
			aria-label="Play"
			width={Math.round(size * 0.38)}
			height={Math.round(size * 0.38)}
			viewBox="0 0 24 24"
			style={{ marginLeft: Math.round(size * 0.05) }}
		>
			<path
				d="M7 3.8c0-.8.9-1.3 1.6-.9l12 7.6c.6.4.6 1.3 0 1.7l-12 7.6c-.7.4-1.6-.1-1.6-.9Z"
				fill={OG_GREEN}
			/>
		</svg>
	</div>
);

const Face = ({ name, size }: { name: string; size: number }) => (
	<div
		style={{
			display: "flex",
			width: size,
			height: size,
			borderRadius: 9999,
			background: OG_GREEN,
			border: `6px solid ${OG_LIME}`,
			boxShadow: `0 0 0 8px ${OG_GREEN}`,
			alignItems: "center",
			justifyContent: "center",
			fontFamily: OG_DISPLAY,
			fontWeight: 800,
			fontSize: Math.round(size * 0.46),
			color: OG_LIME,
		}}
	>
		{name.trim().charAt(0).toUpperCase() || "A"}
	</div>
);

const ThumbnailImage = ({ thumbnail }: { thumbnail: OgThumbnail }) => {
	const rect = coverRect(thumbnail, { width: THUMB_W, height: THUMB_H });
	return (
		<div
			style={{
				display: "flex",
				position: "absolute",
				top: rect.top,
				left: rect.left,
				width: rect.width,
				height: rect.height,
				backgroundImage: `url(${thumbnail.src})`,
				backgroundSize: `${rect.width}px ${rect.height}px`,
				backgroundRepeat: "no-repeat",
			}}
		/>
	);
};

const videoTitleSize = (title: string) => {
	if (title.length <= 24) return 68;
	if (title.length <= 48) return 56;
	return 46;
};

const videoLayout = (
	video: VideoOgData,
	thumbnail: OgThumbnail | undefined,
	grain: string,
) => (
	<OgCanvas grain={grain}>
		<div
			style={{
				display: "flex",
				position: "absolute",
				top: Math.round((OG_HEIGHT - THUMB_H) / 2),
				right: 64,
				width: THUMB_W,
				height: THUMB_H,
				borderRadius: 28,
				overflow: "hidden",
				alignItems: "center",
				justifyContent: "center",
				background: "#12361F",
			}}
		>
			{thumbnail && <ThumbnailImage thumbnail={thumbnail} />}
			<PlayButton size={112} />
			{video.duration != null && video.duration > 0 && (
				<div
					style={{
						display: "flex",
						position: "absolute",
						right: 18,
						bottom: 18,
						padding: "6px 14px",
						borderRadius: 999,
						background: "rgba(13,42,27,0.82)",
						fontSize: 22,
						fontWeight: 600,
						color: OG_INK,
					}}
				>
					{formatDuration(video.duration)}
				</div>
			)}
		</div>
		<div
			style={{
				display: "flex",
				position: "absolute",
				top: Math.round((OG_HEIGHT - THUMB_H) / 2 + THUMB_H / 2 - FACE / 2),
				right: 64 + THUMB_W - FACE / 2,
			}}
		>
			<Face name={video.ownerName ?? "Aside"} size={FACE} />
		</div>
		<div
			style={{
				display: "flex",
				position: "absolute",
				top: 0,
				left: 0,
				width: 440,
				height: "100%",
				padding: "64px 0 64px 64px",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			<Wordmark />
			<div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
				<Headline size={videoTitleSize(video.title)} lines={4}>
					{video.title}
				</Headline>
				{video.ownerName && (
					<div
						style={{
							display: "block",
							fontSize: 26,
							fontWeight: 600,
							color: OG_SOFT,
							lineClamp: 1,
						}}
					>
						{`From ${video.ownerName}`}
					</div>
				)}
			</div>
		</div>
	</OgCanvas>
);

const statusLayout = (
	{ heading, subline }: { heading: string; subline: string },
	grain: string,
) => (
	<OgCanvas grain={grain}>
		<div
			style={{
				display: "flex",
				position: "absolute",
				top: 0,
				left: 0,
				width: "100%",
				height: "100%",
				padding: "64px 96px",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			<Wordmark />
			<div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
				<Headline size={84} lines={2}>
					{heading}
				</Headline>
				<Body size={32}>{subline}</Body>
			</div>
			<div
				style={{ display: "flex", height: 8, width: 96, background: OG_LIME }}
			/>
		</div>
	</OgCanvas>
);

const STATUS_COPY = {
	locked: {
		heading: "This aside is private",
		subline: "Ask the person who sent it for access, or sign in to watch.",
	},
	expired: {
		heading: "This link has expired",
		subline: "Ask the person who sent it for a new one.",
	},
	"not-found": {
		heading: "This aside is gone",
		subline: "It was deleted, or the link is wrong.",
	},
} as const;

export async function renderVideoOg(variant: VideoOgVariant) {
	const screenshotUrl =
		variant.kind === "video" ? variant.video.screenshotUrl : undefined;
	const [fonts, grain, thumbnail] = await Promise.all([
		loadOgFonts(),
		loadGrain(),
		screenshotUrl ? loadOgThumbnail(screenshotUrl) : undefined,
	]);
	const element =
		variant.kind === "video"
			? videoLayout(variant.video, thumbnail, grain)
			: statusLayout(STATUS_COPY[variant.kind], grain);

	return new ImageResponse(element, {
		width: OG_WIDTH,
		height: OG_HEIGHT,
		fonts,
		headers: VIDEO_OG_HEADERS,
	});
}

export type VideoOgStatus = Exclude<VideoOgVariant["kind"], "video">;

const statusImages = new Map<VideoOgStatus, Promise<ArrayBuffer>>();

export async function renderVideoOgStatus(kind: VideoOgStatus) {
	let image = statusImages.get(kind);
	if (!image) {
		const rendered = renderVideoOg({ kind }).then((response) =>
			response.arrayBuffer(),
		);
		rendered.catch(() => {
			if (statusImages.get(kind) === rendered) statusImages.delete(kind);
		});
		statusImages.set(kind, rendered);
		image = rendered;
	}
	return new Response(await image, {
		headers: { "content-type": "image/png", ...VIDEO_OG_HEADERS },
	});
}
