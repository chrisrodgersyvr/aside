"use client";

import { limeButton } from "./ui-buttons";

interface RecordingButtonProps {
	disabled?: boolean;
	starting?: boolean;
	onStart: () => void;
}

export const RecordingButton = ({
	disabled = false,
	starting = false,
	onStart,
}: RecordingButtonProps) => (
	<button
		type="button"
		disabled={disabled}
		onClick={onStart}
		className={`${limeButton} w-full pl-6 pr-8 sm:w-auto ${starting ? "!opacity-100" : ""}`}
	>
		{starting ? (
			<span
				className="size-5 animate-spin rounded-full border-2 border-[#0D2A1B] border-t-transparent"
				aria-hidden
			/>
		) : (
			<span className="size-5 rounded-full bg-[#0D2A1B]" aria-hidden />
		)}
		{starting ? "Starting" : "Record"}
	</button>
);
