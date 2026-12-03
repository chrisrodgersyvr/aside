import type { PropsWithChildren } from "react";
import { AppProviders } from "../Layout/AppProviders";
import { ShareNowProvider } from "./[videoId]/_components/RelativeTime";

export const dynamic = "force-dynamic";

export default function ShareLayout({ children }: PropsWithChildren) {
	return (
		<AppProviders>
			<div className="flex flex-col min-h-screen bg-[var(--aside-page)]">
				<div className="flex flex-col flex-1">
					<ShareNowProvider now={Date.now()}>{children}</ShareNowProvider>
				</div>
			</div>
		</AppProviders>
	);
}
