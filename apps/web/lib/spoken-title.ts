const DEFAULT_TITLE = /^((Cap )?(Upload|Recording)|Untitled)(( - |, ).*)?$/;

export const isDefaultVideoTitle = (name: string | null | undefined) =>
	!name || DEFAULT_TITLE.test(name.trim());

const MAX_TITLE_LENGTH = 60;

// The first sentence the speaker says becomes the title, so nobody has to type
// one. Trimmed to a word boundary when the sentence runs long.
export function firstSpokenSentence(
	words: ReadonlyArray<{ text: string }>,
): string | null {
	const picked: string[] = [];
	for (const word of words) {
		const text = word.text.trim();
		if (!text) continue;
		picked.push(text);
		if (/[.!?]["')\]]?$/.test(text) && picked.length >= 3) break;
		if (picked.join(" ").length > MAX_TITLE_LENGTH * 2) break;
	}
	if (picked.length === 0) return null;

	let title = picked.join(" ").replace(/[.!?,;:]+$/, "");
	if (title.length > MAX_TITLE_LENGTH) {
		const cut = title.slice(0, MAX_TITLE_LENGTH);
		const lastSpace = cut.lastIndexOf(" ");
		title = `${cut.slice(0, lastSpace > 20 ? lastSpace : MAX_TITLE_LENGTH)}…`;
	}
	title = title.charAt(0).toUpperCase() + title.slice(1);
	return title.length >= 3 ? title : null;
}
