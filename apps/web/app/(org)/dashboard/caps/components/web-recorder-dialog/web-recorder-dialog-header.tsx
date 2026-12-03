"use client";

import { Logo } from "@cap/ui";
import { Settings2, X } from "lucide-react";

interface WebRecorderDialogHeaderProps {
	isBusy: boolean;
	onClose: () => void;
	onSettings?: () => void;
	showLogo?: boolean;
	showClose?: boolean;
}

export const WebRecorderDialogHeader = ({
	isBusy,
	onClose,
	onSettings,
	showLogo = true,
	showClose = true,
}: WebRecorderDialogHeaderProps) => (
	<div className="flex items-center justify-between">
		<div className="flex items-center gap-6">
			{showLogo && <Logo white className="h-8 w-auto" />}
			<span
				className={`aside-label opacity-60 ${showLogo ? "hidden sm:inline" : ""}`}
			>
				New recording
			</span>
		</div>
		<div className="flex items-center gap-2">
			{onSettings && (
				<button
					type="button"
					onClick={onSettings}
					aria-label="Recorder settings"
					className="flex h-12 items-center gap-2 rounded-full px-3 text-[14px] font-medium opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E]"
				>
					<Settings2 className="size-5" aria-hidden />
					<span>Settings</span>
				</button>
			)}
			{showClose && (
				<button
					type="button"
					onClick={onClose}
					disabled={isBusy}
					aria-label="Close"
					className="flex size-12 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E] disabled:cursor-not-allowed disabled:opacity-40"
				>
					<X className="size-5" />
				</button>
			)}
		</div>
	</div>
);
