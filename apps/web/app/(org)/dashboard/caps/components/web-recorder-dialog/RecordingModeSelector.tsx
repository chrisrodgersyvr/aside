"use client";

import clsx from "clsx";
import { AppWindow, Globe, type LucideIcon, MonitorIcon } from "lucide-react";

export type RecordingMode = "fullscreen" | "window" | "tab" | "camera";

interface RecordingModeSelectorProps {
	mode: RecordingMode;
	disabled?: boolean;
	onModeChange: (mode: RecordingMode) => void;
}

const OPTIONS: { value: RecordingMode; label: string; icon: LucideIcon }[] = [
	{ value: "fullscreen", label: "Full screen", icon: MonitorIcon },
	{ value: "window", label: "Window", icon: AppWindow },
	{ value: "tab", label: "Browser tab", icon: Globe },
];
// "camera" (camera only, no screen) stays in the type for phones, which cannot
// share a screen and fall back to it automatically. It is no longer offered here:
// the face circle is its own on/off control beside this picker.

export const RecordingModeSelector = ({
	mode,
	disabled = false,
	onModeChange,
}: RecordingModeSelectorProps) => (
	<div
		role="radiogroup"
		aria-label="What to record"
		className="grid w-full grid-cols-3 gap-1 rounded-3xl bg-[rgba(238,245,228,0.08)] p-1 sm:flex sm:w-auto sm:rounded-full"
	>
		{OPTIONS.map(({ value, label, icon: Icon }) => {
			const on = mode === value;
			return (
				// biome-ignore lint/a11y/useSemanticElements: segmented control styled as pills
				<button
					key={value}
					type="button"
					role="radio"
					aria-checked={on}
					disabled={disabled}
					onClick={() => onModeChange(value)}
					className={clsx(
						"flex min-h-12 items-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium transition-colors disabled:cursor-not-allowed",
						on
							? "bg-[#EEF5E4] text-[#0D2A1B]"
							: "text-[#EEF5E4]/70 hover:text-[#EEF5E4]",
					)}
				>
					<Icon className="size-4 shrink-0" aria-hidden />
					{label}
				</button>
			);
		})}
	</div>
);
