import { describe, expect, it } from "vitest";
import { linkExpiryFromOption } from "@/lib/link-expiry";

describe("linkExpiryFromOption", () => {
	const now = new Date("2026-12-01T00:00:00Z");
	it("maps options to timestamps", () => {
		expect(linkExpiryFromOption("never", now)).toBeNull();
		expect(linkExpiryFromOption("1d", now)).toBe("2026-12-02T00:00:00.000Z");
		expect(linkExpiryFromOption("7d", now)).toBe("2026-12-08T00:00:00.000Z");
		expect(linkExpiryFromOption("30d", now)).toBe("2026-12-31T00:00:00.000Z");
	});
});
