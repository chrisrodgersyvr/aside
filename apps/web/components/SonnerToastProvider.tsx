"use client";

import { Toaster } from "sonner";

export function SonnerToaster() {
	return (
		<Toaster
			position="top-center"
			theme="dark"
			toastOptions={{
				unstyled: true,
				classNames: {
					toast:
						"flex w-[min(356px,calc(100vw-32px))] items-start gap-3 rounded-2xl bg-[#0D2A1B] px-5 py-4 text-[14px] leading-5 text-[#EEF5E4] shadow-[0_12px_40px_rgba(13,42,27,0.3)] ring-1 ring-[#EEF5E4]/15",
					title: "font-semibold",
					description: "mt-1 text-[#EEF5E4]/70",
					icon: "mt-0.5 text-[#C6F26E]",
					actionButton:
						"rounded-full bg-[#C6F26E] px-4 py-2 text-[13px] font-bold text-[#0D2A1B]",
					cancelButton:
						"rounded-full bg-[#EEF5E4]/10 px-4 py-2 text-[13px] font-semibold text-[#EEF5E4]",
					closeButton: "bg-[#0D2A1B] text-[#EEF5E4]",
				},
			}}
		/>
	);
}
