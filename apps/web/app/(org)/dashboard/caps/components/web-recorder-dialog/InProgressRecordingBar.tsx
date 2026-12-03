"use client";
import type { RecorderPhase } from "@cap/recorder-core/recorder-types";
import clsx from "clsx";
import { Pause, Play, RotateCcw } from "lucide-react";
import {
	type MouseEvent as ReactMouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { formatClock } from "@/lib/player-time";

const clamp = (value: number, min: number, max: number) => {
	if (Number.isNaN(value)) return min;
	if (max < min) return min;
	return Math.min(Math.max(value, min), max);
};

interface InProgressRecordingBarProps {
	phase: RecorderPhase;
	durationMs: number;
	uploadPercent: number | null;
	onStop: () => void | Promise<void>;
	onPause?: () => void | Promise<void>;
	onResume?: () => void | Promise<void>;
	onRestart?: () => void | Promise<void>;
	isRestarting?: boolean;
	onRetryUpload?: () => Promise<void>;
}

const DRAG_PADDING = 12;

const barButton =
	"flex size-10 items-center justify-center rounded-full text-[#EEF5E4] transition-colors hover:bg-[#EEF5E4]/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E] disabled:cursor-not-allowed disabled:opacity-40";

const run = (action: (() => void | Promise<void>) | undefined) => {
	if (!action) return;
	try {
		Promise.resolve(action()).catch((error) => {
			console.error("Recorder action failed", error);
		});
	} catch (error) {
		console.error("Recorder action failed", error);
	}
};

export const InProgressRecordingBar = ({
	phase,
	durationMs,
	uploadPercent,
	onStop,
	onPause,
	onResume,
	onRestart,
	isRestarting = false,
	onRetryUpload,
}: InProgressRecordingBarProps) => {
	const [mounted, setMounted] = useState(false);
	const [position, setPosition] = useState<{ x: number; y: number } | null>(
		null,
	);
	const [isDragging, setIsDragging] = useState(false);
	const dragOffsetRef = useRef({ x: 0, y: 0 });
	const containerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		setMounted(true);
		return () => setMounted(false);
	}, []);

	useEffect(() => {
		if (!mounted || position) return;
		const raf = window.requestAnimationFrame(() => {
			const rect = containerRef.current?.getBoundingClientRect();
			if (!rect) return;
			setPosition({
				x: clamp(
					(window.innerWidth - rect.width) / 2,
					DRAG_PADDING,
					window.innerWidth - rect.width - DRAG_PADDING,
				),
				y: DRAG_PADDING,
			});
		});
		return () => window.cancelAnimationFrame(raf);
	}, [mounted, position]);

	useEffect(() => {
		const handleResize = () => {
			const rect = containerRef.current?.getBoundingClientRect();
			if (!rect) return;
			setPosition((prev) =>
				prev
					? {
							x: clamp(
								prev.x,
								DRAG_PADDING,
								window.innerWidth - rect.width - DRAG_PADDING,
							),
							y: clamp(
								prev.y,
								DRAG_PADDING,
								window.innerHeight - rect.height - DRAG_PADDING,
							),
						}
					: prev,
			);
		};
		window.addEventListener("resize", handleResize);
		return () => window.removeEventListener("resize", handleResize);
	}, []);

	const handlePointerDown = useCallback(
		(event: ReactMouseEvent<HTMLDivElement>) => {
			if (
				(event.target as HTMLElement)?.closest("[data-no-drag]") ||
				event.button !== 0 ||
				!position
			) {
				return;
			}
			event.preventDefault();
			setIsDragging(true);
			dragOffsetRef.current = {
				x: event.clientX - position.x,
				y: event.clientY - position.y,
			};
		},
		[position],
	);

	useEffect(() => {
		if (!isDragging) return;
		const handleMouseMove = (event: MouseEvent) => {
			const rect = containerRef.current?.getBoundingClientRect();
			const width = rect?.width ?? 320;
			const height = rect?.height ?? 56;
			setPosition({
				x: clamp(
					event.clientX - dragOffsetRef.current.x,
					DRAG_PADDING,
					window.innerWidth - width - DRAG_PADDING,
				),
				y: clamp(
					event.clientY - dragOffsetRef.current.y,
					DRAG_PADDING,
					window.innerHeight - height - DRAG_PADDING,
				),
			});
		};
		const handleMouseUp = () => setIsDragging(false);
		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);
		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, [isDragging]);

	if (!mounted) return null;

	const isPaused = phase === "paused";
	const isLive = phase === "recording" || isPaused;
	const canTogglePause = isPaused ? Boolean(onResume) : Boolean(onPause);
	const canRestart = Boolean(onRestart) && !isRestarting;

	const label = isLive
		? isPaused
			? "Paused"
			: "Recording"
		: phase === "error"
			? "Upload failed"
			: phase === "completed"
				? "Done"
				: uploadPercent !== null && phase === "uploading"
					? `Uploading, ${uploadPercent}%`
					: phase === "uploading"
						? "Uploading"
						: "Finishing up";

	return createPortal(
		// biome-ignore lint/a11y/noStaticElementInteractions: the floating bar captures pointer events for drag
		<div
			ref={containerRef}
			className={clsx(
				"fixed z-[650] pointer-events-auto",
				isDragging ? "cursor-grabbing" : "cursor-grab",
			)}
			style={{
				left: `${position?.x ?? 0}px`,
				top: `${position?.y ?? DRAG_PADDING}px`,
				visibility: position ? "visible" : "hidden",
			}}
			onMouseDown={handlePointerDown}
			role="presentation"
		>
			<output
				aria-live="polite"
				className="aside-grain flex items-center gap-3 rounded-full bg-[#0D2A1B] py-2 pl-5 pr-2 text-[#EEF5E4] shadow-[0_12px_40px_rgba(13,42,27,0.35)] ring-1 ring-[#EEF5E4]/15"
			>
				{isLive ? (
					<>
						<span
							className={clsx(
								"size-2.5 shrink-0 rounded-full",
								isPaused ? "bg-[#EEF5E4]/50" : "animate-pulse bg-[#C6F26E]",
							)}
							aria-hidden
						/>
						<span className="aside-display min-w-[64px] text-[22px] leading-none tabular-nums">
							{formatClock(durationMs / 1000)}
						</span>
						<span className="sr-only">{label}</span>
						<div className="flex items-center gap-1" data-no-drag>
							<button
								type="button"
								onClick={() => run(isPaused ? onResume : onPause)}
								disabled={!canTogglePause}
								aria-label={isPaused ? "Resume recording" : "Pause recording"}
								className={barButton}
							>
								{isPaused ? (
									<Play className="size-4" aria-hidden />
								) : (
									<Pause className="size-4" aria-hidden />
								)}
							</button>
							<button
								type="button"
								onClick={() => run(onRestart)}
								disabled={!canRestart}
								aria-label="Restart recording"
								aria-busy={isRestarting}
								className={barButton}
							>
								<RotateCcw
									className={clsx("size-4", isRestarting && "animate-spin")}
									aria-hidden
								/>
							</button>
							<button
								type="button"
								onClick={() => run(onStop)}
								className="ml-1 flex h-10 items-center gap-2 rounded-full bg-[#C6F26E] pl-4 pr-5 text-[14px] font-bold text-[#0D2A1B] transition-colors hover:bg-[#b5e45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EEF5E4]"
							>
								<span
									className="size-3 rounded-[3px] bg-[#0D2A1B]"
									aria-hidden
								/>
								Stop
							</button>
						</div>
					</>
				) : (
					<>
						<span className="text-[14px] font-semibold tabular-nums">
							{label}
						</span>
						<div className="flex items-center gap-2" data-no-drag>
							{phase === "error" && onRetryUpload ? (
								<button
									type="button"
									onClick={() => run(onRetryUpload)}
									className="flex h-10 items-center rounded-full bg-[#C6F26E] px-5 text-[14px] font-bold text-[#0D2A1B] transition-colors hover:bg-[#b5e45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EEF5E4]"
								>
									Retry upload
								</button>
							) : phase === "uploading" && uploadPercent !== null ? (
								<div
									className="mr-3 h-1.5 w-24 overflow-hidden rounded-full bg-[#EEF5E4]/20"
									role="progressbar"
									aria-valuemin={0}
									aria-valuemax={100}
									aria-valuenow={uploadPercent}
								>
									<div
										className="h-full rounded-full bg-[#C6F26E] transition-[width] duration-300"
										style={{ width: `${uploadPercent}%` }}
									/>
								</div>
							) : (
								<span className="mr-3 h-10" aria-hidden />
							)}
						</div>
					</>
				)}
			</output>
		</div>,
		document.body,
	);
};
