import { formatDuration } from "@/lib/format-duration";
import { describe, expect, it } from "vitest";
import {
	groupLabel,
	heroEyebrow,
	heroHeadline,
	heroVerdict,
	initials,
	type LibraryEntryFacts,
	rowDate,
	rowStatus,
} from "@/lib/aside-library";

const now = new Date(2026, 11, 1, 15, 0); // Tue Dec 1 2026, 3:00 pm local
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000);

const base = (over: Partial<LibraryEntryFacts> = {}): LibraryEntryFacts => ({
	createdAt: hoursAgo(2),
	audience: { kind: "people", names: ["AD"], sentAt: hoursAgo(2) },
	opens: { names: [], anonymous: 0, firstAt: null },
	expiresAt: null,
	comments: 0,
	...over,
});

describe("aside library wording", () => {
	it("names the person who opened it and never claims a repeat count", () => {
		const facts = base({
			opens: { names: ["AD"], anonymous: 0, firstAt: hoursAgo(1) },
		});
		expect(heroVerdict(facts, now)).toBe("AD opened it.");
		expect(heroEyebrow(facts, now)).toBe("Sent to AD, 2 hours ago");
		expect(rowStatus(facts, now)).toMatchObject({
			headline: "Opened by AD",
			detail: "First opened 1 hour ago",
			strong: true,
		});
	});

	it("says not opened when nobody has", () => {
		const facts = base();
		expect(heroVerdict(facts, now)).toBe("Not opened yet.");
		expect(rowStatus(facts, now)).toMatchObject({
			headline: "Not opened yet",
			detail: "Sent 2 hours ago",
		});
	});

	it("counts anonymous link viewers as people", () => {
		const facts = base({
			audience: { kind: "link" },
			opens: { names: ["AD"], anonymous: 2, firstAt: hoursAgo(1) },
		});
		expect(heroVerdict(facts, now)).toBe("Opened by 3 people.");
		expect(rowStatus(facts, now).headline).toBe("Opened by 3 people");
	});

	it("words private and expired links", () => {
		expect(heroVerdict(base({ audience: { kind: "private" } }), now)).toBe(
			"Not shared yet.",
		);
		expect(
			rowStatus(base({ audience: { kind: "private" } }), now),
		).toMatchObject({ headline: "Not shared", detail: "Private" });
		const expired = base({
			audience: { kind: "link" },
			expiresAt: new Date(2026, 10, 19, 9, 0),
		});
		expect(heroVerdict(expired, now)).toBe("Link expired.");
		expect(heroHeadline(expired, now)).toBe("Record an aside.");
		expect(rowStatus(expired, now)).toMatchObject({
			headline: "Link expired",
			detail: "Expired Nov 19",
		});
		const expiring = base({
			audience: { kind: "link" },
			expiresAt: new Date(2026, 11, 3, 9, 0),
		});
		expect(rowStatus(expiring, now).detail).toBe("Link expires Dec 3");
	});

	it("dates and groups rows like the design", () => {
		expect(rowDate(new Date(2026, 11, 1, 14, 10), now)).toBe("Today, 2:10 pm");
		expect(rowDate(new Date(2026, 10, 30, 16, 48), now)).toBe(
			"Yesterday, 4:48 pm",
		);
		expect(rowDate(new Date(2026, 10, 27, 10, 0), now)).toBe("Friday, Nov 27");
		expect(rowDate(new Date(2026, 10, 13, 10, 0), now)).toBe("Nov 13");
		expect(groupLabel(new Date(2026, 11, 1, 9, 0), now)).toBe("Today");
		expect(groupLabel(new Date(2026, 10, 27, 9, 0), now)).toBe("This week");
		expect(groupLabel(new Date(2026, 10, 13, 9, 0), now)).toBe(
			"Earlier in November",
		);
		expect(groupLabel(new Date(2025, 10, 13, 9, 0), now)).toBe("November 2025");
	});

	it("formats durations and initials", () => {
		expect(formatDuration(64)).toBe("1:04");
		expect(formatDuration(93.47)).toBe("1:33");
		expect(formatDuration(3725)).toBe("1:02:05");
		expect(formatDuration(null)).toBeNull();
		expect(initials("AD")).toBe("AD");
		expect(initials("Chris Rodgers")).toBe("CR");
		expect(initials("Chris")).toBe("C");
	});
});
