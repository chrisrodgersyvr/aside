export const LINK_EXPIRY_OPTIONS = ["never", "1d", "7d", "30d"] as const;
export type LinkExpiryOption = (typeof LINK_EXPIRY_OPTIONS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

export function linkExpiryFromOption(
	option: LinkExpiryOption,
	now: Date = new Date(),
): string | null {
	switch (option) {
		case "never":
			return null;
		case "1d":
			return new Date(now.getTime() + DAY_MS).toISOString();
		case "7d":
			return new Date(now.getTime() + 7 * DAY_MS).toISOString();
		case "30d":
			return new Date(now.getTime() + 30 * DAY_MS).toISOString();
	}
}
