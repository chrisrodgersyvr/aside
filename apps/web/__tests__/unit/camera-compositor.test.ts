import { describe, expect, it } from "vitest";
import {
	cameraBubbleGeometry,
	containRect,
	coverSquare,
	shouldBakeCamera,
} from "@/app/(org)/dashboard/caps/components/web-recorder-dialog/camera-compositor";

describe("cameraBubbleGeometry", () => {
	it("sits bottom left at about a tenth of the width, top at 55%", () => {
		const g = cameraBubbleGeometry(1920, 1080);
		expect(g.diameter).toBe(192);
		expect(g.x).toBeGreaterThan(0);
		expect(g.x).toBeLessThan(60);
		expect(g.y).toBe(594);
		expect(g.y + g.diameter).toBeLessThanOrEqual(1080);
		expect(g.ringWidth).toBeGreaterThanOrEqual(2);
	});

	it("scales with a 4K frame", () => {
		const g = cameraBubbleGeometry(3840, 2160);
		expect(g.diameter).toBe(384);
		expect(g.y).toBe(1188);
	});

	it("stays fully inside a short, wide frame", () => {
		const g = cameraBubbleGeometry(1920, 400);
		expect(g.diameter).toBe(120);
		expect(g.y + g.diameter).toBeLessThanOrEqual(400);
		expect(g.y).toBeGreaterThanOrEqual(0);
	});
});

describe("frame fitting", () => {
	it("crops the camera to a centred square", () => {
		expect(coverSquare(1280, 720)).toEqual({ sx: 280, sy: 0, side: 720 });
		expect(coverSquare(720, 1280)).toEqual({ sx: 0, sy: 280, side: 720 });
	});

	it("letterboxes a screen frame that changed shape", () => {
		expect(containRect(1000, 1000, 2000, 1000)).toEqual({
			dx: 500,
			dy: 0,
			dw: 1000,
			dh: 1000,
		});
		expect(containRect(1920, 1080, 1920, 1080)).toEqual({
			dx: 0,
			dy: 0,
			dw: 1920,
			dh: 1080,
		});
	});
});

describe("shouldBakeCamera", () => {
	it("bakes the circle into tabs and windows, not a full screen", () => {
		expect(shouldBakeCamera("browser")).toBe(true);
		expect(shouldBakeCamera("window")).toBe(true);
		expect(shouldBakeCamera(undefined)).toBe(true);
		expect(shouldBakeCamera("monitor")).toBe(false);
	});
});
