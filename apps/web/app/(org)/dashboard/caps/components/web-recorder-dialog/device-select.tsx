"use client";

import clsx from "clsx";
import { CameraIcon, ChevronDown, MicIcon } from "lucide-react";
import { useState } from "react";
import { useMediaPermission } from "./useMediaPermission";
import { NO_CAMERA, NO_MICROPHONE } from "./web-recorder-constants";

type DeviceKind = "camera" | "microphone";

interface DeviceSelectProps {
	kind: DeviceKind;
	devices: MediaDeviceInfo[];
	selectedId: string | null;
	dialogOpen: boolean;
	disabled?: boolean;
	onChange: (deviceId: string | null) => void;
	onRefresh: () => Promise<void> | void;
	/** Leave out the "off" choice when a separate control turns the device off. */
	hideOff?: boolean;
}

const OFF_VALUE = "__off__";

const COPY = {
	camera: {
		off: NO_CAMERA,
		allow: "Allow camera",
		fallback: "Camera",
		denied:
			"The camera is blocked. Allow it from the lock icon in the address bar, then try again.",
		none: "No camera found.",
		Icon: CameraIcon,
	},
	microphone: {
		off: NO_MICROPHONE,
		allow: "Allow mic",
		fallback: "Microphone",
		denied:
			"The microphone is blocked. Allow it from the lock icon in the address bar, then try again.",
		none: "No microphone found.",
		Icon: MicIcon,
	},
} as const;

export const DeviceSelect = ({
	kind,
	devices,
	selectedId,
	dialogOpen,
	disabled = false,
	onChange,
	onRefresh,
	hideOff = false,
}: DeviceSelectProps) => {
	const copy = COPY[kind];
	const { state, requestPermission } = useMediaPermission(kind, dialogOpen);
	const [requesting, setRequesting] = useState(false);
	const [blocked, setBlocked] = useState(false);
	const [missing, setMissing] = useState(false);
	const needsPermission = devices.length === 0;
	const on = selectedId !== null;
	const isDenied = blocked || state === "denied";

	const handleAllow = async () => {
		setRequesting(true);
		setMissing(false);
		try {
			const granted = await requestPermission();
			if (granted) {
				setBlocked(false);
				await Promise.resolve(onRefresh());
			}
		} catch (error) {
			if (
				error instanceof DOMException &&
				(error.name === "NotFoundError" ||
					error.name === "OverconstrainedError")
			) {
				setMissing(true);
			} else {
				setBlocked(true);
			}
		} finally {
			setRequesting(false);
		}
	};

	const message = isDenied ? copy.denied : missing ? copy.none : null;

	return (
		<div className="flex w-full flex-col gap-2 sm:w-[188px]">
			{needsPermission ? (
				<button
					type="button"
					onClick={handleAllow}
					disabled={disabled || requesting}
					className="flex h-12 w-full items-center gap-3 rounded-full bg-[#EEF5E4]/[0.08] px-4 text-left text-[14px] font-medium text-[#EEF5E4] transition-colors hover:bg-[#EEF5E4]/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E] disabled:opacity-60"
				>
					<copy.Icon className="size-4 shrink-0 opacity-70" aria-hidden />
					<span className="flex-1 truncate">{copy.allow}</span>
					<span className="aside-label text-[10px] text-[#C6F26E]">
						{requesting ? "Asking" : "Needed"}
					</span>
				</button>
			) : (
				<label
					className={clsx(
						"relative flex h-12 w-full items-center gap-3 rounded-full bg-[#EEF5E4]/[0.08] pl-4 pr-10 text-[14px] text-[#EEF5E4] transition-colors focus-within:ring-2 focus-within:ring-[#C6F26E]",
						disabled ? "opacity-60" : "hover:bg-[#EEF5E4]/[0.14]",
					)}
				>
					<span
						className={clsx(
							"size-2 shrink-0 rounded-full",
							on ? "bg-[#C6F26E]" : "bg-[#EEF5E4]/30",
						)}
						aria-hidden
					/>
					<span className="sr-only">{copy.fallback}</span>
					<select
						value={selectedId ?? OFF_VALUE}
						title={
							devices.find((d) => d.deviceId === selectedId)?.label?.trim() ||
							undefined
						}
						disabled={disabled}
						onChange={(event) =>
							onChange(
								event.target.value === OFF_VALUE ? null : event.target.value,
							)
						}
						className="h-full min-w-0 flex-1 cursor-pointer appearance-none overflow-hidden text-ellipsis whitespace-nowrap bg-transparent font-medium focus:outline-none disabled:cursor-not-allowed"
					>
						{(!hideOff || !on) && (
							<option value={OFF_VALUE} className="bg-[#0D2A1B] text-[#EEF5E4]">
								{copy.off}
							</option>
						)}
						{devices.map((device, index) => (
							<option
								key={device.deviceId}
								value={device.deviceId}
								className="bg-[#0D2A1B] text-[#EEF5E4]"
							>
								{device.label?.trim() || `${copy.fallback} ${index + 1}`}
							</option>
						))}
					</select>
					<ChevronDown
						className="pointer-events-none absolute right-4 size-4 opacity-60"
						aria-hidden
					/>
				</label>
			)}
			{message && (
				<p
					role="alert"
					className="px-2 text-[12px] leading-4 text-[#EEF5E4]/70"
				>
					{message}
				</p>
			)}
		</div>
	);
};
