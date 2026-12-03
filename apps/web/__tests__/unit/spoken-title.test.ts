import { describe, expect, it } from "vitest";
import { firstSpokenSentence, isDefaultVideoTitle } from "@/lib/spoken-title";

const words = (text: string) => text.split(" ").map((t) => ({ text: t }));

describe("spoken title", () => {
	it("uses the first sentence", () => {
		expect(
			firstSpokenSentence(
				words("quick one on the orders page before Thursday. Then more."),
			),
		).toBe("Quick one on the orders page before Thursday");
	});

	it("skips a too-short opener", () => {
		expect(firstSpokenSentence(words("Hi Ad. This is the plan."))).toBe(
			"Hi Ad. This is the plan",
		);
	});

	it("trims long sentences at a word boundary", () => {
		const long = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
		const title = firstSpokenSentence(words(long)) ?? "";
		expect(title.length).toBeLessThanOrEqual(81);
		expect(title.endsWith("…")).toBe(true);
	});

	it("returns null with no speech", () => {
		expect(firstSpokenSentence([])).toBeNull();
	});

	it("only replaces default titles", () => {
		expect(isDefaultVideoTitle("Cap Upload - 30 November 2026")).toBe(true);
		expect(isDefaultVideoTitle("Cap Recording - 30 November 2026")).toBe(true);
		expect(isDefaultVideoTitle("Recording, 3 December 2026")).toBe(true);
		expect(isDefaultVideoTitle("Orders page notes")).toBe(false);
	});
});
