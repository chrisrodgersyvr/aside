"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftIcon } from "lucide-react";

interface SettingsPanelProps {
	open: boolean;
	rememberDevices: boolean;
	onClose: () => void;
	onRememberDevicesChange: (value: boolean) => void;
}

export const SettingsPanel = ({
	open,
	rememberDevices,
	onClose,
	onRememberDevicesChange,
}: SettingsPanelProps) => (
	<AnimatePresence>
		{open && (
			<motion.div
				key="web-recorder-settings"
				initial={{ opacity: 0, y: -12 }}
				animate={{ opacity: 1, y: 0 }}
				exit={{ opacity: 0, y: -12 }}
				transition={{ duration: 0.2, ease: "easeOut" }}
				className="aside-grain absolute inset-0 z-40 flex flex-col gap-8 rounded-2xl bg-[#0D2A1B] p-6 text-[#EEF5E4] sm:p-8"
			>
				<div className="flex items-center justify-between">
					<button
						type="button"
						onClick={onClose}
						className="flex h-10 items-center gap-2 rounded-full pr-3 text-[14px] font-medium text-[#EEF5E4]/80 transition-colors hover:text-[#EEF5E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E]"
					>
						<ArrowLeftIcon className="size-4" aria-hidden />
						Back
					</button>
					<span className="aside-label opacity-60">Settings</span>
					<span className="w-16" aria-hidden />
				</div>
				<div className="mx-auto flex w-full max-w-xl flex-col gap-6">
					<h2 className="aside-display text-[32px] leading-9">
						Recorder settings
					</h2>
					<div className="flex items-center justify-between gap-6 rounded-3xl bg-[#EEF5E4]/[0.06] p-5">
						<div>
							<p className="text-[16px] font-semibold">
								Remember my camera and microphone
							</p>
							<p className="mt-1 text-[14px] leading-5 text-[#EEF5E4]/70">
								Pick the same devices next time you record.
							</p>
						</div>
						<button
							type="button"
							role="switch"
							aria-checked={rememberDevices}
							aria-label="Remember my camera and microphone"
							onClick={() => onRememberDevicesChange(!rememberDevices)}
							className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D2A1B] ${rememberDevices ? "bg-[#C6F26E]" : "bg-[#EEF5E4]/25"}`}
						>
							<span
								className={`absolute top-1 size-6 rounded-full bg-[#0D2A1B] transition-[left,background-color] ${rememberDevices ? "left-7" : "left-1 bg-[#EEF5E4]"}`}
							/>
						</button>
					</div>
					<p className="text-[14px] leading-6 text-[#EEF5E4]/70">
						Recordings upload while you record, so your link is ready the moment
						you press Stop. Keep this tab open until it finishes.
					</p>
				</div>
			</motion.div>
		)}
	</AnimatePresence>
);
