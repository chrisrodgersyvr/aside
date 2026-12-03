"use client";

import clsx from "clsx";
import { CameraIcon, CameraOffIcon } from "lucide-react";

export const CAMERA_ON_KEY = "aside-recorder-camera-on";

/** Remembered camera choice; on unless the person turned it off last time. */
export const readCameraOn = () => {
	if (typeof window === "undefined") return true;
	try {
		return window.localStorage.getItem(CAMERA_ON_KEY) !== "false";
	} catch {
		return true;
	}
};

export const writeCameraOn = (on: boolean) => {
	try {
		window.localStorage.setItem(CAMERA_ON_KEY, on ? "true" : "false");
	} catch {}
};

/**
 * Turns the face circle on or off. Separate from the source picker on purpose:
 * the screen is what you share, the camera is whether you appear with it.
 */
export const CameraToggle = ({
	on,
	disabled = false,
	onChange,
}: {
	on: boolean;
	disabled?: boolean;
	onChange: (on: boolean) => void;
}) => {
	const Icon = on ? CameraIcon : CameraOffIcon;
	return (
		<button
			type="button"
			role="switch"
			aria-checked={on}
			aria-label="Camera"
			disabled={disabled}
			onClick={() => onChange(!on)}
			className={clsx(
				"flex h-12 shrink-0 items-center gap-3 rounded-full pl-4 pr-3 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E] disabled:cursor-not-allowed disabled:opacity-60",
				on
					? "bg-[#C6F26E]/[0.14] text-[#EEF5E4] hover:bg-[#C6F26E]/[0.2]"
					: "bg-[#EEF5E4]/[0.08] text-[#EEF5E4]/70 hover:bg-[#EEF5E4]/[0.14] hover:text-[#EEF5E4]",
			)}
		>
			<Icon className="size-4 shrink-0" aria-hidden />
			<span className="whitespace-nowrap">
				{on ? "Camera on" : "Camera off"}
			</span>
			<span
				aria-hidden
				className={clsx(
					"relative h-5 w-8 rounded-full transition-colors",
					on ? "bg-[#C6F26E]" : "bg-[#EEF5E4]/25",
				)}
			>
				<span
					className={clsx(
						"absolute top-0.5 size-4 rounded-full bg-[#0D2A1B] transition-[left] motion-reduce:transition-none",
						on ? "left-[14px]" : "left-0.5",
					)}
				/>
			</span>
		</button>
	);
};
