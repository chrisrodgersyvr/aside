import { readFile } from "node:fs/promises";
import path from "node:path";

export type OgFont = {
	name: string;
	data: ArrayBuffer;
	weight: 400 | 600 | 800;
	style: "normal";
};

export const OG_DISPLAY = "Bricolage Grotesque";
export const OG_TEXT = "Hanken Grotesk";

let fontsPromise: Promise<OgFont[]> | null = null;

const loadFont = async (
	name: string,
	file: string,
	weight: OgFont["weight"],
): Promise<OgFont> => {
	const data = await readFile(
		path.join(process.cwd(), "lib", "og", "fonts", file),
	);
	return {
		name,
		data: data.buffer.slice(
			data.byteOffset,
			data.byteOffset + data.byteLength,
		) as ArrayBuffer,
		weight,
		style: "normal",
	};
};

export const loadOgFonts = () => {
	fontsPromise ??= Promise.all([
		loadFont(OG_DISPLAY, "Bricolage-ExtraBold.ttf", 800),
		loadFont(OG_TEXT, "Hanken-Regular.ttf", 400),
		loadFont(OG_TEXT, "Hanken-SemiBold.ttf", 600),
	]).catch((error) => {
		fontsPromise = null;
		throw error;
	});
	return fontsPromise;
};
