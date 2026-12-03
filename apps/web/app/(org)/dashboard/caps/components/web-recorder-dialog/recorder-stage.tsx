"use client";

import type { RecorderPhase } from "@cap/recorder-core/recorder-types";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { formatClock } from "@/lib/player-time";
import type { RecordingMode } from "./RecordingModeSelector";
import {
	StageCameraBubble,
	type StageCameraBubbleHandle,
	type StageCameraBubbleProps,
} from "./StageCameraBubble";

interface RecorderStageProps {
	mode: RecordingMode;
	phase: RecorderPhase;
	isSettingUp: boolean;
	countdown: number | null;
	isRecording: boolean;
	durationMs: number;
	uploadPercent: number | null;
	cameraId: string | null;
	portraitImage?: StageCameraBubbleProps["portraitImage"];
	portraitName?: string | null;
	bubbleRef: Ref<StageCameraBubbleHandle>;
	cannotRecord: boolean;
	phoneNote: boolean;
	/** The camera switch is off: no face circle, screen only. */
	cameraOff?: boolean;
	onNavigateAway: () => void;
	onCancelCountdown: () => void;
}

const StageText = ({
	title,
	children,
}: {
	title: string;
	children?: ReactNode;
}) => (
	<>
		<p className="aside-display text-[24px] leading-8 text-[#EEF5E4] sm:text-[32px] sm:leading-[40px]">
			{title}
		</p>
		{children && (
			<p className="max-w-md text-[14px] leading-6 text-[#EEF5E4]/80">
				{children}
			</p>
		)}
	</>
);

export const RecorderStage = ({
	mode,
	phase,
	isSettingUp,
	countdown,
	isRecording,
	durationMs,
	uploadPercent,
	cameraId,
	portraitImage,
	portraitName,
	bubbleRef,
	cannotRecord,
	cameraOff = false,
	phoneNote,
	onNavigateAway,
	onCancelCountdown,
}: RecorderStageProps) => {
	const isPaused = phase === "paused";
	const finishing =
		phase === "creating" || phase === "uploading" || phase === "converting";
	const idle = phase === "idle" && !isSettingUp;

	let content: ReactNode;

	if (cannotRecord) {
		content = (
			<>
				<StageText title="This browser cannot record.">
					Aside records from Chrome or Edge on a computer. Your library is still
					here.
				</StageText>
				<Link
					href="/dashboard/caps"
					onClick={onNavigateAway}
					className="mt-2 inline-flex min-h-12 items-center rounded-full bg-[#C6F26E] px-6 py-3 text-[14px] font-bold text-[#0D2A1B] transition-colors hover:bg-[#b5e45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EEF5E4]"
				>
					Back to library
				</Link>
			</>
		);
	} else if (countdown !== null) {
		content = (
			<>
				<div className="relative flex h-[168px] items-center justify-center sm:h-[232px]">
					<AnimatePresence mode="popLayout">
						<motion.span
							key={countdown}
							initial={{ opacity: 0, scale: 0.7 }}
							animate={{ opacity: 1, scale: 1 }}
							exit={{ opacity: 0, scale: 1.25 }}
							transition={{ duration: 0.35, ease: "easeOut" }}
							className="aside-display absolute text-[168px] leading-none text-[#C6F26E] sm:text-[232px]"
							aria-hidden
						>
							{countdown}
						</motion.span>
					</AnimatePresence>
					<span className="sr-only" aria-live="polite">
						Recording starts in {countdown}
					</span>
				</div>
				<span className="aside-label flex items-center gap-2 text-[#EEF5E4]/80">
					<span
						className="size-3 animate-spin rounded-full border-2 border-[#C6F26E] border-t-transparent"
						aria-hidden
					/>
					Starting
				</span>
				<button
					type="button"
					onClick={onCancelCountdown}
					className="inline-flex h-12 items-center rounded-full bg-[#EEF5E4]/[0.1] px-6 text-[14px] font-semibold text-[#EEF5E4] transition-colors hover:bg-[#EEF5E4]/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E]"
				>
					Cancel
				</button>
			</>
		);
	} else if (isSettingUp) {
		content = (
			<StageText
				title={
					mode === "camera" ? "Starting your camera." : "Choose what to share."
				}
			>
				{mode === "camera"
					? "One moment."
					: "Pick a screen, window or tab in the browser prompt."}
			</StageText>
		);
	} else if (isRecording) {
		content = (
			<>
				<span className="aside-label flex items-center gap-2 text-[#EEF5E4]/80">
					<span
						className={clsx(
							"size-2.5 rounded-full",
							isPaused ? "bg-[#EEF5E4]/50" : "animate-pulse bg-[#C6F26E]",
						)}
						aria-hidden
					/>
					{isPaused ? "Paused" : "Recording"}
				</span>
				<span
					className={clsx(
						"aside-display text-[88px] leading-none tabular-nums sm:text-[144px]",
						isPaused ? "text-[#EEF5E4]/50" : "text-[#EEF5E4]",
					)}
				>
					{formatClock(durationMs / 1000)}
				</span>
			</>
		);
	} else if (finishing) {
		const percent = phase === "uploading" ? uploadPercent : null;
		content = (
			<>
				<StageText
					title={
						percent !== null
							? `Uploading, ${percent}%`
							: phase === "creating"
								? "Finishing up."
								: "Uploading."
					}
				>
					Keep this tab open. Your video opens when it is ready.
				</StageText>
				<div
					className="mt-2 h-2 w-full max-w-sm overflow-hidden rounded-full bg-[#EEF5E4]/15"
					role="progressbar"
					aria-label="Upload progress"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={percent ?? undefined}
				>
					<div
						className={clsx(
							"h-full rounded-full bg-[#C6F26E] transition-[width] duration-300",
							percent === null && "w-1/3 animate-pulse",
						)}
						style={percent !== null ? { width: `${percent}%` } : undefined}
					/>
				</div>
			</>
		);
	} else if (phase === "completed") {
		content = <StageText title="Done.">Opening your video.</StageText>;
	} else if (phase === "error") {
		content = (
			<StageText title="The upload did not finish.">
				Your recording is kept on this computer. Retry, or download it.
			</StageText>
		);
	} else if (mode === "camera") {
		content = (
			<>
				<StageText title="Just you, on camera.">
					{cameraId
						? "Press Record when you are ready."
						: "Choose a camera below, then press Record."}
				</StageText>
			</>
		);
	} else {
		content = (
			<StageText title="Your screen shows here when you press Record.">
				{cameraOff
					? "Pick what to share. Your camera is off, so it is just the screen."
					: "Pick what to share. Your camera circle records with you."}
			</StageText>
		);
	}

	return (
		<div className="relative">
			<div
				data-recorder-stage
				className="flex min-h-[260px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-[#EEF5E4]/10 bg-[#EEF5E4]/[0.04] px-6 py-8 text-center sm:aspect-[16/10] sm:max-h-[56vh] sm:min-h-0"
			>
				{content}
				{phoneNote && idle && (
					<p className="max-w-sm text-[14px] leading-5 text-[#EEF5E4]/80">
						Screen recording needs a computer. Camera only works here.
					</p>
				)}
			</div>
			{idle && !cannotRecord && !(cameraOff && mode !== "camera") && (
				<StageCameraBubble
					ref={bubbleRef}
					cameraId={cameraId}
					portraitImage={portraitImage}
					portraitName={portraitName}
				/>
			)}
		</div>
	);
};
