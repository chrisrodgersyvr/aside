import sharp from "sharp";

const WIDTH = 1136;
const FRAME_WIDTH = 1040;
const FACE = 176;
const GREEN = "#0D2A1B";
const LIME = "#C6F26E";

const initialsOf = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("") || "?";

const escapeXml = (value: string) =>
	value.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The brand move in one image: the sender's circle sits on the left edge of
// the video frame, half in and half out. Built as one PNG because email
// clients do not reliably support overlapping, positioned elements.
export async function buildEdgeThumbnail({
	thumbnail,
	senderName,
	senderImage,
}: {
	thumbnail: Buffer | null;
	senderName: string;
	senderImage?: Buffer | null;
}): Promise<Buffer> {
	const frameHeight = Math.round((FRAME_WIDTH * 10) / 16);
	const offsetX = WIDTH - FRAME_WIDTH;
	const height = frameHeight;

	// Grained green frame (radius 16 at 1x, scaled for the 2x PNG). The poster
	// sits inside it; with no poster the frame shows a lime play ring.
	const RADIUS = 32;
	const INSET = 20;
	const grain = await sharp({
		create: {
			width: FRAME_WIDTH,
			height: frameHeight,
			channels: 3,
			background: { r: 128, g: 128, b: 128 },
			noise: { type: "gaussian", mean: 128, sigma: 40 },
		},
	})
		.greyscale()
		.png()
		.toBuffer();
	const base = await sharp({
		create: {
			width: FRAME_WIDTH,
			height: frameHeight,
			channels: 4,
			background: GREEN,
		},
	})
		.composite([{ input: grain, blend: "soft-light" }])
		.png()
		.toBuffer();
	const inner = thumbnail
		? await sharp(thumbnail)
				.resize(FRAME_WIDTH - INSET * 2, frameHeight - INSET * 2, {
					fit: "cover",
					position: "top",
				})
				.composite([
					{
						input: Buffer.from(
							`<svg width="${FRAME_WIDTH - INSET * 2}" height="${frameHeight - INSET * 2}"><rect width="${FRAME_WIDTH - INSET * 2}" height="${frameHeight - INSET * 2}" rx="${RADIUS - INSET / 2}" ry="${RADIUS - INSET / 2}"/></svg>`,
						),
						blend: "dest-in",
					},
				])
				.png()
				.toBuffer()
		: Buffer.from(
				`<svg width="${FRAME_WIDTH}" height="${frameHeight}" xmlns="http://www.w3.org/2000/svg"><circle cx="${FRAME_WIDTH / 2}" cy="${frameHeight / 2}" r="96" fill="none" stroke="${LIME}" stroke-width="10"/><path d="M${FRAME_WIDTH / 2 - 28} ${frameHeight / 2 - 44}L${FRAME_WIDTH / 2 + 52} ${frameHeight / 2}L${FRAME_WIDTH / 2 - 28} ${frameHeight / 2 + 44}Z" fill="${LIME}"/></svg>`,
			);
	const frame = await sharp(base)
		.composite([
			thumbnail
				? { input: inner, left: INSET, top: INSET }
				: { input: inner, left: 0, top: 0 },
		])
		.png()
		.toBuffer();

	const roundedMask = Buffer.from(
		`<svg width="${FRAME_WIDTH}" height="${frameHeight}"><rect width="${FRAME_WIDTH}" height="${frameHeight}" rx="${RADIUS}" ry="${RADIUS}"/></svg>`,
	);
	const roundedFrame = await sharp(frame)
		.composite([{ input: roundedMask, blend: "dest-in" }])
		.png()
		.toBuffer();

	const faceInner = senderImage
		? await sharp(senderImage)
				.resize(FACE, FACE, { fit: "cover" })
				.composite([
					{
						input: Buffer.from(
							`<svg width="${FACE}" height="${FACE}"><circle cx="${FACE / 2}" cy="${FACE / 2}" r="${FACE / 2}"/></svg>`,
						),
						blend: "dest-in",
					},
				])
				.png()
				.toBuffer()
		: Buffer.from(
				`<svg width="${FACE}" height="${FACE}" xmlns="http://www.w3.org/2000/svg"><circle cx="${FACE / 2}" cy="${FACE / 2}" r="${FACE / 2}" fill="${GREEN}"/><text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="60" fill="${LIME}">${escapeXml(initialsOf(senderName))}</text></svg>`,
			);

	const ring = Buffer.from(
		`<svg width="${FACE + 16}" height="${FACE + 16}" xmlns="http://www.w3.org/2000/svg"><circle cx="${(FACE + 16) / 2}" cy="${(FACE + 16) / 2}" r="${(FACE + 16) / 2}" fill="#FFFFFF"/><circle cx="${(FACE + 16) / 2}" cy="${(FACE + 16) / 2}" r="${FACE / 2 - 1.5}" fill="none" stroke="${LIME}" stroke-width="6"/></svg>`,
	);

	const faceLeft = offsetX - (FACE + 16) / 2;
	const faceTop = height - FACE - 56;

	return sharp({
		create: {
			width: WIDTH,
			height,
			channels: 4,
			background: { r: 255, g: 255, b: 255, alpha: 1 },
		},
	})
		.composite([
			{ input: roundedFrame, left: offsetX, top: 0 },
			{ input: ring, left: Math.max(0, faceLeft), top: faceTop },
			{ input: faceInner, left: Math.max(0, faceLeft) + 8, top: faceTop + 8 },
			{
				input: Buffer.from(
					`<svg width="${FACE + 16}" height="${FACE + 16}" xmlns="http://www.w3.org/2000/svg"><circle cx="${(FACE + 16) / 2}" cy="${(FACE + 16) / 2}" r="${FACE / 2 - 1.5}" fill="none" stroke="${LIME}" stroke-width="6"/></svg>`,
				),
				left: Math.max(0, faceLeft),
				top: faceTop,
			},
		])
		.png()
		.toBuffer();
}

export async function buildFacePng({
	name,
	image,
}: {
	name: string;
	image?: Buffer | null;
}): Promise<Buffer> {
	const size = 112;
	const circle = `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/>`;
	const inner = image
		? await sharp(image)
				.resize(size, size, { fit: "cover" })
				.composite([
					{
						input: Buffer.from(
							`<svg width="${size}" height="${size}">${circle}</svg>`,
						),
						blend: "dest-in",
					},
				])
				.png()
				.toBuffer()
		: Buffer.from(
				`<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${GREEN}"/><text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="48" fill="${LIME}">${escapeXml(initialsOf(name).slice(0, 1))}</text></svg>`,
			);
	const ring = Buffer.from(
		`<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 4}" fill="none" stroke="${LIME}" stroke-width="8"/></svg>`,
	);
	return sharp(inner)
		.composite([{ input: ring, left: 0, top: 0 }])
		.png()
		.toBuffer();
}
