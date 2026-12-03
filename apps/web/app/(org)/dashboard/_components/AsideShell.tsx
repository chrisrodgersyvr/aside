import { AsideTopBar } from "@/components/AsideTopBar";

// One centred column for every signed-in page: header and content share
// the same 1280px cap so wide monitors do not stretch rows edge to edge.
export function AsideShell({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex flex-col w-full min-h-screen bg-[var(--aside-page)] text-[var(--aside-green)]">
			<div className="flex flex-col flex-1 mx-auto w-full max-w-[1280px]">
				<AsideTopBar />
				{children}
			</div>
		</div>
	);
}
