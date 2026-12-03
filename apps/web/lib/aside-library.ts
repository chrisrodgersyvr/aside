// Wording for the Aside library screen. Everything here is derived from what
// the app really records, so every sentence on the page stays true:
// - who can watch comes from the video's public flag, viewer grants and
//   organization shares;
// - "opened" comes from view notifications. A signed-in viewer is recorded
//   once per video (by name), an anonymous viewer once per browser session.
//   The app does not count repeat opens or know how much was played, so the
//   copy says "opened", never "watched twice".

export type Audience =
	| { kind: "private" }
	| { kind: "people"; names: string[]; sentAt: Date }
	| { kind: "team"; name: string }
	| { kind: "link" };

export type Opens = {
	names: string[];
	anonymous: number;
	firstAt: Date | null;
};

export type LibraryEntryFacts = {
	createdAt: Date;
	audience: Audience;
	opens: Opens;
	expiresAt: Date | null;
	comments: number;
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];
const WEEKDAYS = [
	"Sunday",
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday",
];

const startOfDay = (date: Date) =>
	new Date(date.getFullYear(), date.getMonth(), date.getDate());

const daysBetween = (earlier: Date, later: Date) =>
	Math.round(
		(startOfDay(later).getTime() - startOfDay(earlier).getTime()) / DAY,
	);

export const clockTime = (date: Date) => {
	const hours = date.getHours();
	const minutes = date.getMinutes().toString().padStart(2, "0");
	const suffix = hours < 12 ? "am" : "pm";
	const twelve = hours % 12 === 0 ? 12 : hours % 12;
	return `${twelve}:${minutes} ${suffix}`;
};

export const shortDate = (date: Date, now: Date) => {
	const base = `${MONTHS[date.getMonth()]?.slice(0, 3)} ${date.getDate()}`;
	return date.getFullYear() === now.getFullYear()
		? base
		: `${base}, ${date.getFullYear()}`;
};

export const relativeTime = (date: Date, now: Date) => {
	const diff = Math.max(0, now.getTime() - date.getTime());
	if (diff < MINUTE) return "just now";
	if (diff < HOUR) {
		const minutes = Math.floor(diff / MINUTE);
		return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
	}
	if (diff < DAY) {
		const hours = Math.floor(diff / HOUR);
		return `${hours} hour${hours === 1 ? "" : "s"} ago`;
	}
	const days = daysBetween(date, now);
	if (days <= 1) return "yesterday";
	if (days < 7) return `${days} days ago`;
	return `on ${shortDate(date, now)}`;
};

/** "Today, 2:10 pm", "Yesterday, 4:48 pm", "Thursday, Nov 27", "Nov 13". */
export const rowDate = (date: Date, now: Date) => {
	const days = daysBetween(date, now);
	if (days <= 0) return `Today, ${clockTime(date)}`;
	if (days === 1) return `Yesterday, ${clockTime(date)}`;
	if (days < 7) return `${WEEKDAYS[date.getDay()]}, ${shortDate(date, now)}`;
	return shortDate(date, now);
};

/** "Today", "This week", "Earlier in November" (with the year if older). */
export const groupLabel = (date: Date, now: Date) => {
	const days = daysBetween(date, now);
	if (days <= 0) return "Today";
	if (days < 7) return "This week";
	const month = MONTHS[date.getMonth()];
	return date.getFullYear() === now.getFullYear()
		? `Earlier in ${month}`
		: `${month} ${date.getFullYear()}`;
};

export const initials = (name: string) => {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return "?";
	if (words.length === 1) {
		const word = words[0] ?? "";
		return (word.length <= 3 ? word : word.slice(0, 1)).toUpperCase();
	}
	return `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}`.toUpperCase();
};

export const joinNames = (names: string[]) => {
	if (names.length === 0) return "";
	if (names.length === 1) return names[0] ?? "";
	if (names.length === 2) return `${names[0]} and ${names[1]}`;
	const others = names.length - 1;
	return `${names[0]} and ${others} others`;
};

export const isExpired = (expiresAt: Date | null, now: Date) =>
	Boolean(expiresAt && expiresAt.getTime() <= now.getTime());

const openCount = (opens: Opens) => opens.names.length + opens.anonymous;

const openedBy = (opens: Opens) => {
	if (opens.anonymous === 0) return joinNames(opens.names);
	const total = openCount(opens);
	return total === 1 ? "one person" : `${total} people`;
};

const isShared = (audience: Audience) => audience.kind !== "private";

/** The small line above the hero headline. */
export const heroEyebrow = (facts: LibraryEntryFacts, now: Date) => {
	const { audience } = facts;
	switch (audience.kind) {
		case "people":
			return `Sent to ${joinNames(audience.names)}, ${relativeTime(audience.sentAt, now)}`;
		case "team":
			return `Shared with ${audience.name}, recorded ${relativeTime(facts.createdAt, now)}`;
		case "link":
			return `Anyone with the link, recorded ${relativeTime(facts.createdAt, now)}`;
		case "private":
			return `Recorded ${relativeTime(facts.createdAt, now)}, only you can watch`;
	}
};

/** The verdict headline for the latest aside. */
export const heroVerdict = (facts: LibraryEntryFacts, now: Date) => {
	if (!isShared(facts.audience)) return "Not shared yet.";
	const opened = openCount(facts.opens) > 0;
	if (isExpired(facts.expiresAt, now))
		return opened
			? `${capitalise(openedBy(facts.opens))} opened it.`
			: "Link expired.";
	if (!opened) return "Not opened yet.";
	if (facts.opens.anonymous === 0)
		return `${joinNames(facts.opens.names)} opened it.`;
	return `Opened by ${openedBy(facts.opens)}.`;
};

/** Hero headline: the verdict for neutral or positive states, an invitation otherwise. */
export const heroHeadline = (facts: LibraryEntryFacts, now: Date) =>
	isExpired(facts.expiresAt, now) && openCount(facts.opens) === 0
		? "Record an aside."
		: heroVerdict(facts, now);

const capitalise = (value: string) =>
	value.length === 0 ? value : `${value[0]?.toUpperCase()}${value.slice(1)}`;

export type RowStatus = { headline: string; detail: string; strong: boolean };

/** The two-line status column on each row. */
export const rowStatus = (facts: LibraryEntryFacts, now: Date): RowStatus => {
	const { audience, opens, expiresAt, comments } = facts;
	if (!isShared(audience))
		return { headline: "Not shared", detail: "Private", strong: false };
	if (expiresAt && isExpired(expiresAt, now))
		return {
			headline: "Link expired",
			detail: `Expired ${shortDate(expiresAt, now)}`,
			strong: false,
		};
	const commentLine =
		comments > 0 ? `${comments} comment${comments === 1 ? "" : "s"}` : null;
	const expiryLine = expiresAt
		? `Link expires ${shortDate(expiresAt, now)}`
		: null;
	if (openCount(opens) > 0) {
		return {
			headline: `Opened by ${openedBy(opens)}`,
			detail:
				commentLine ??
				expiryLine ??
				(opens.firstAt
					? `First opened ${relativeTime(opens.firstAt, now)}`
					: ""),
			strong: true,
		};
	}
	return {
		headline: "Not opened yet",
		detail:
			audience.kind === "people"
				? `Sent ${relativeTime(audience.sentAt, now)}`
				: (commentLine ?? expiryLine ?? "Link has no expiry"),
		strong: false,
	};
};
