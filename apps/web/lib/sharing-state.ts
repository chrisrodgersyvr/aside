export type SharingMode = "private" | "link" | "people";

export type SharingPerson = {
	email: string;
	name: string | null;
	invitedAt: string;
	status: "pending" | "opened";
};

export type SharingState = {
	mode: SharingMode;
	expiresAt: string | null;
	allowDownload: boolean;
	people: SharingPerson[];
};

export type SharingSummary = {
	mode: SharingMode;
	expiresAt: string | null;
	people: number;
	opened: number;
};

export const summarizeSharing = (state: SharingState): SharingSummary => ({
	mode: state.mode,
	expiresAt: state.expiresAt,
	people: state.people.length,
	opened: state.people.filter((person) => person.status === "opened").length,
});

export const sharingPillLabel = (summary: SharingSummary, now: number) => {
	if (summary.expiresAt && new Date(summary.expiresAt).getTime() <= now)
		return "Link expired";
	switch (summary.mode) {
		case "private":
			return "Only you";
		case "link":
			return "Anyone with the link";
		case "people":
			return summary.people === 1 ? "1 person" : `${summary.people} people`;
	}
};
