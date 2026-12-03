import { describe, expect, it } from "vitest";
import { createEditTranscript } from "@/lib/edit-transcript";
import { whisperSegmentsToWords } from "@/lib/whisper-local";

const seg = (text: string, from: number, to: number) => ({
	text,
	offsets: { from, to },
});

describe("whisperSegmentsToWords", () => {
	it("turns per-word segments into timed words", () => {
		const words = whisperSegmentsToWords([
			seg("", 0, 50),
			seg(" Hi", 50, 140),
			seg(" there", 140, 600),
		]);
		expect(words.map((w) => [w.text, w.start, w.end])).toEqual([
			["Hi", 50, 140],
			["there", 140, 600],
		]);
	});

	it("glues continuation pieces and punctuation onto the previous word", () => {
		const words = whisperSegmentsToWords([
			seg(" it", 0, 100),
			seg("'s", 100, 180),
			seg(" done", 180, 400),
			seg(".", 400, 420),
		]);
		expect(words.map((w) => w.text)).toEqual(["it's", "done."]);
		expect(words[1]?.end).toBe(420);
	});

	it("drops bracketed non-speech markers", () => {
		const words = whisperSegmentsToWords([
			seg(" [BLANK_AUDIO]", 0, 1000),
			seg(" (music)", 1000, 2000),
			seg(" Hello", 2000, 2300),
		]);
		expect(words.map((w) => w.text)).toEqual(["Hello"]);
	});

	it("feeds the same edit transcript builder AssemblyAI results use", () => {
		const words = whisperSegmentsToWords([
			seg(" Hello", 0, 300),
			seg(" world", 300, 700),
		]);
		const transcript = createEditTranscript(
			{ words, language_code: "en", speech_model_used: "whisper.cpp/test" },
			1000,
		);
		expect(transcript.words.map((w) => w.text)).toEqual(["Hello", "world"]);
		expect(transcript.speechModelUsed).toBe("whisper.cpp/test");
	});
});
