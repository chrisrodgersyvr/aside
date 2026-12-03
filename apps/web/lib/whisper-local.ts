import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { serverEnv } from "@cap/env";

export type LocalTranscriptWord = {
	text: string;
	start: number;
	end: number;
	confidence: number | null;
	speaker: null;
	channel: null;
};

export type LocalTranscript = {
	id: string;
	status: "completed" | "error";
	error?: string;
	text: string;
	words: LocalTranscriptWord[];
	audio_duration: number;
	language_code: string | null;
	speech_model_used: string;
};

type WhisperJsonSegment = {
	offsets?: { from?: number; to?: number };
	text?: string;
};

type WhisperJson = {
	result?: { language?: string };
	transcription?: WhisperJsonSegment[];
};

export const isLocalWhisperConfigured = () => {
	const env = serverEnv();
	return (
		env.TRANSCRIBE_PROVIDER === "whisper" &&
		Boolean(env.WHISPER_CLI_PATH) &&
		Boolean(env.WHISPER_MODEL_PATH)
	);
};

// whisper.cpp run with `-ml 1 -sow` emits one segment per word. A segment
// without a leading space continues the previous word (contractions, split
// numbers, trailing punctuation), so it is glued back on.
export function whisperSegmentsToWords(
	segments: readonly WhisperJsonSegment[],
): LocalTranscriptWord[] {
	const words: LocalTranscriptWord[] = [];
	for (const segment of segments) {
		const raw = segment.text ?? "";
		const from = segment.offsets?.from;
		const to = segment.offsets?.to;
		if (!raw.trim() || typeof from !== "number" || typeof to !== "number") {
			continue;
		}
		if (/^\s*\[.*\]\s*$/.test(raw) || /^\s*\(.*\)\s*$/.test(raw)) continue;

		const previous = words[words.length - 1];
		if (previous && !/^\s/.test(raw)) {
			previous.text += raw.trim();
			previous.end = Math.max(previous.end, to);
			continue;
		}
		words.push({
			text: raw.trim(),
			start: from,
			end: Math.max(from, to),
			confidence: null,
			speaker: null,
			channel: null,
		});
	}
	return words.filter((w) => /[\p{L}\p{N}]/u.test(w.text));
}

const run = (command: string, args: string[]) =>
	new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
		const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
		let stdout = "";
		let stderr = "";
		child.stdout.on("data", (chunk) => {
			stdout += chunk;
		});
		child.stderr.on("data", (chunk) => {
			stderr += chunk;
			if (stderr.length > 64_000) stderr = stderr.slice(-32_000);
		});
		child.on("error", reject);
		child.on("close", (code) => {
			if (code === 0) resolve({ stdout, stderr });
			else
				reject(
					new Error(
						`${path.basename(command)} exited with ${code}: ${stderr.slice(-2000)}`,
					),
				);
		});
	});

export async function transcribeWithLocalWhisper(
	audio: Buffer | Uint8Array,
	language: string | undefined,
): Promise<LocalTranscript> {
	const env = serverEnv();
	const cli = env.WHISPER_CLI_PATH;
	const model = env.WHISPER_MODEL_PATH;
	if (!cli || !model) {
		throw new Error("WHISPER_CLI_PATH and WHISPER_MODEL_PATH must be set");
	}

	const dir = await fs.mkdtemp(path.join(os.tmpdir(), "whisper-"));
	const input = path.join(dir, "input");
	const wav = path.join(dir, "audio.wav");
	const outBase = path.join(dir, "out");
	const started = Date.now();

	try {
		await fs.writeFile(input, audio);
		await run(process.env.FFMPEG_PATH || "ffmpeg", [
			"-y",
			"-loglevel",
			"error",
			"-i",
			input,
			"-ar",
			"16000",
			"-ac",
			"1",
			"-c:a",
			"pcm_s16le",
			wav,
		]);

		const wavStat = await fs.stat(wav);
		const audioDurationSeconds = Math.max(0, (wavStat.size - 44) / 32000);

		const lang = language && language !== "auto" ? language : "auto";
		const threads =
			env.WHISPER_THREADS ??
			String(Math.max(2, Math.min(8, os.cpus().length - 2)));
		await run(cli, [
			"-m",
			model,
			"-f",
			wav,
			"-l",
			lang,
			"-t",
			threads,
			"-ml",
			"1",
			"-sow",
			"-oj",
			"-of",
			outBase,
			"--prompt",
			"Aside is a tool for recording and sharing video walkthroughs.",
			"-np",
		]);

		const parsed = JSON.parse(
			await fs.readFile(`${outBase}.json`, "utf8"),
		) as WhisperJson;
		const words = whisperSegmentsToWords(parsed.transcription ?? []);
		const elapsed = (Date.now() - started) / 1000;
		console.log(
			`[whisper] transcribed ${audioDurationSeconds.toFixed(1)}s of audio in ${elapsed.toFixed(1)}s (${words.length} words, model ${path.basename(model)})`,
		);

		if (words.length === 0) {
			return {
				id: `whisper-${started}`,
				status: "error",
				error: "No spoken audio detected",
				text: "",
				words: [],
				audio_duration: audioDurationSeconds,
				language_code: parsed.result?.language ?? null,
				speech_model_used: `whisper.cpp/${path.basename(model)}`,
			};
		}

		return {
			id: `whisper-${started}`,
			status: "completed",
			text: words.map((w) => w.text).join(" "),
			words,
			audio_duration: audioDurationSeconds,
			language_code: parsed.result?.language ?? null,
			speech_model_used: `whisper.cpp/${path.basename(model)}`,
		};
	} finally {
		await fs.rm(dir, { recursive: true, force: true });
	}
}

// Same shape as the slice of the AssemblyAI client the transcription workflow
// uses, so captions, the edit transcript and search are built the same way.
export const localWhisperClient = {
	transcripts: {
		transcribe: (params: {
			audio: Buffer | Uint8Array | string;
			language_code?: string;
		}) => {
			if (typeof params.audio === "string") {
				throw new Error("Local Whisper needs the audio bytes, not a URL");
			}
			return transcribeWithLocalWhisper(params.audio, params.language_code);
		},
	},
};
