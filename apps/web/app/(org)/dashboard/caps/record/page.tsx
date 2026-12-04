import { videoCapStatus } from "@cap/database/aside-limits";
import { getCurrentUser } from "@cap/database/auth/session";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SourceNotice } from "@/components/SourceNotice";
import { RecordVideoPage } from "./RecordVideoPage";

export const metadata: Metadata = {
	title: "Record",
};

export const dynamic = "force-dynamic";

export default async function RecordVideoRoute() {
	const user = await getCurrentUser();
	if (!user) redirect("/login");
	const cap = await videoCapStatus(user.id);
	if (cap.full) return <LibraryFull limit={cap.limit} />;
	return <RecordVideoPage />;
}

// Reached by a bookmark or an old tab once the library holds the cap: the
// recorder never opens, so nothing recorded is lost on save.
function LibraryFull({ limit }: { limit: number }) {
	return (
		<main className="flex flex-col flex-1 px-4 sm:px-12">
			<section className="flex flex-col gap-6 items-start p-6 rounded-3xl aside-grain bg-[var(--aside-green)] text-[var(--aside-ink)] sm:p-12">
				<h1 className="aside-library-display text-[40px] leading-[42px] tracking-[-0.03em] text-balance sm:text-[56px] sm:leading-[58px]">
					Your library is full.
				</h1>
				<p className="max-w-[34rem] text-lg font-semibold leading-7 text-[var(--aside-lime)] text-balance">
					Aside keeps {limit} asides per person, which is how it stays free.
					Delete one you no longer need and you can record again.
				</p>
				<Link
					href="/dashboard/caps#library"
					className="aside-pill inline-flex items-center px-7 h-14 text-base font-bold leading-6 rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-lime)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-green)]"
				>
					Pick one to delete
				</Link>
			</section>
			<SourceNotice className="pt-16 pb-10 mt-auto text-[var(--aside-muted)]" />
		</main>
	);
}
