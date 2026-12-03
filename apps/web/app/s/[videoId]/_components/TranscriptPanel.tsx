"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatTranscriptAsParagraphs } from "@/lib/transcript-text";
import {
	parseTranscriptVTT,
	type TranscriptEntry,
} from "./utils/parse-transcript-vtt";

function useCurrentTime(videoRef: React.RefObject<HTMLVideoElement | null>) {
	const [time, setTime] = useState(0);
	useEffect(() => {
		let attached: HTMLVideoElement | null = null;
		const update = () => setTime(attached?.currentTime ?? 0);
		const attach = () => {
			const video = videoRef.current;
			if (!video || video === attached) return;
			attached?.removeEventListener("timeupdate", update);
			attached?.removeEventListener("seeked", update);
			attached = video;
			video.addEventListener("timeupdate", update);
			video.addEventListener("seeked", update);
		};
		attach();
		const poll = setInterval(attach, 500);
		return () => {
			clearInterval(poll);
			attached?.removeEventListener("timeupdate", update);
			attached?.removeEventListener("seeked", update);
		};
	}, [videoRef]);
	return time;
}

export function TranscriptPanel({
	videoId,
	status,
	vtt,
	canRetry,
	onSeek,
	videoRef,
}: {
	videoId: string;
	status: string | null;
	vtt: string | null;
	canRetry: boolean;
	onSeek: (time: number) => void;
	videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
	const queryClient = useQueryClient();
	const [retried, setRetried] = useState(false);
	const [copied, setCopied] = useState(false);
	const entries = useMemo<TranscriptEntry[]>(
		() => (vtt ? parseTranscriptVTT(vtt) : []),
		[vtt],
	);
	const currentTime = useCurrentTime(videoRef);
	const activeId = useMemo(() => {
		let active: number | null = null;
		for (const entry of entries) {
			if (entry.startTime <= currentTime + 0.05) active = entry.id;
			else break;
		}
		return active;
	}, [entries, currentTime]);
	const activeRef = useRef<HTMLButtonElement | null>(null);
	const listRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		const row = activeRef.current;
		const list = listRef.current;
		if (!row || !list || activeId === null) return;
		const rowTop = row.offsetTop - list.offsetTop;
		if (
			rowTop < list.scrollTop ||
			rowTop + row.offsetHeight > list.scrollTop + list.clientHeight
		) {
			list.scrollTo({
				top: rowTop - list.clientHeight / 3,
				behavior: "smooth",
			});
		}
	}, [activeId]);

	const retry = useMutation({
		mutationFn: async () => {
			const response = await fetch(
				`/api/videos/${videoId}/retry-transcription`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
				},
			);
			if (!response.ok) throw new Error("Retry failed");
		},
		onSuccess: () => {
			setRetried(true);
			queryClient.invalidateQueries({ queryKey: ["videoStatus", videoId] });
			queryClient.invalidateQueries({ queryKey: ["transcript", videoId] });
		},
	});

	const copy = async () => {
		if (entries.length === 0) return;
		try {
			await navigator.clipboard.writeText(
				formatTranscriptAsParagraphs(entries),
			);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {}
	};

	const failed = status === "ERROR" && !retried;
	const skipped = status === "SKIPPED";
	const transcribing =
		retried ||
		status === "PROCESSING" ||
		status === null ||
		status === undefined;
	const loadingContent = status === "COMPLETE" && vtt === null;

	let body: React.ReactNode;
	if (failed) {
		body = (
			<TranscriptNote
				title={canRetry ? "The transcript failed" : "No transcript"}
				line={
					canRetry
						? "The video is fine. Try transcribing it again."
						: "A transcript is not available for this aside."
				}
			>
				{canRetry && (
					<button
						type="button"
						onClick={() => retry.mutate()}
						disabled={retry.isPending}
						className="px-5 h-11 text-sm font-semibold rounded-full bg-[var(--aside-green)] text-[var(--aside-ink)] hover:brightness-125 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]"
					>
						{retry.isPending ? "Retrying" : "Retry transcript"}
					</button>
				)}
				{retry.isError && (
					<p role="alert" className="text-sm text-[#9A2B1F]">
						Could not retry. Try again.
					</p>
				)}
			</TranscriptNote>
		);
	} else if (skipped) {
		body = (
			<TranscriptNote
				title="No transcript"
				line="This aside was not transcribed."
			/>
		);
	} else if (transcribing || loadingContent) {
		body = (
			<TranscriptNote
				title="Transcribing"
				line="Usually under a minute. The words appear here by themselves."
			>
				<div
					aria-hidden
					className="overflow-hidden w-40 h-1.5 rounded-full bg-[#0D2A1B]/10"
				>
					<div className="w-1/3 h-full rounded-full animate-pulse bg-[var(--aside-green)]" />
				</div>
			</TranscriptNote>
		);
	} else if (entries.length === 0) {
		body = (
			<TranscriptNote
				title="No speech found"
				line="There was nothing to transcribe in this recording."
			/>
		);
	} else {
		body = (
			<div
				ref={listRef}
				className="overflow-y-auto relative flex-1 px-3 pb-4 min-h-0"
			>
				{entries.map((entry) => {
					const active = entry.id === activeId;
					return (
						<button
							key={entry.id}
							ref={active ? activeRef : undefined}
							type="button"
							aria-current={active ? "true" : undefined}
							onClick={() => onSeek(entry.startTime)}
							className={`flex gap-3 items-baseline py-2.5 px-3 w-full text-left rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[var(--aside-green)] ${
								active
									? "bg-[var(--aside-row-on)] text-[var(--aside-green)]"
									: "text-[#0D2A1B]/85 hover:bg-[var(--aside-field)]"
							}`}
						>
							<span className="w-12 text-sm font-semibold tabular-nums shrink-0 text-[#0D2A1B]/80">
								{entry.timestamp}
							</span>
							<span className="flex-1 min-w-0 text-[15px] leading-6">
								{entry.text}
							</span>
						</button>
					);
				})}
			</div>
		);
	}

	return (
		<section
			aria-label="Transcript"
			className="flex flex-col min-h-0 bg-white rounded-3xl"
		>
			<div className="flex justify-between items-center px-6 h-20 shrink-0">
				<h2 className="aside-display text-xl text-[var(--aside-green)]">
					Transcript
				</h2>
				{entries.length > 0 && (
					<button
						type="button"
						onClick={copy}
						className="flex gap-2 items-center px-4 h-10 text-sm font-semibold rounded-full bg-[var(--aside-field)] text-[var(--aside-green)] hover:bg-[var(--aside-row-on)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]"
					>
						{copied ? (
							<Check className="size-4" />
						) : (
							<Copy className="size-4" />
						)}
						{copied ? "Copied" : "Copy transcript"}
					</button>
				)}
			</div>
			{body}
		</section>
	);
}

function TranscriptNote({
	title,
	line,
	children,
}: {
	title: string;
	line: string;
	children?: React.ReactNode;
}) {
	return (
		<output className="flex flex-col flex-1 gap-3 justify-center items-center px-8 pt-4 pb-12 text-center">
			<h3 className="aside-display text-2xl leading-7 text-[var(--aside-green)]">
				{title}
			</h3>
			<p className="text-[15px] leading-6 text-balance text-[#0D2A1B]/80">
				{line}
			</p>
			{children}
		</output>
	);
}
