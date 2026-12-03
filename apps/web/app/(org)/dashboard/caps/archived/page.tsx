import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import { videos } from "@cap/database/schema";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SourceNotice } from "@/components/SourceNotice";
import { ArchivedList } from "./ArchivedList";

export const metadata: Metadata = {
	title: "Archived",
};

export default async function ArchivedCapsPage() {
	const user = await getCurrentUser();
	if (!user) redirect("/login");

	const rows = await db()
		.select({
			id: videos.id,
			name: videos.name,
			archivedAt: videos.archivedAt,
		})
		.from(videos)
		.where(and(eq(videos.ownerId, user.id), isNotNull(videos.archivedAt)))
		.orderBy(desc(videos.archivedAt))
		.limit(300);

	return (
		<main className="flex flex-col flex-1 gap-8 px-4 sm:px-12">
			<div className="flex flex-col gap-2">
				<h1 className="aside-library-display text-[44px] leading-[48px] tracking-[-0.03em]">
					Archived
				</h1>
				<p className="text-base leading-6 text-[var(--aside-ink-soft)]">
					Out of your library, still yours. Restore them any time.
				</p>
			</div>
			<ArchivedList
				items={rows.map((row) => ({
					id: row.id,
					name: row.name,
					archivedAt: (row.archivedAt ?? new Date()).toISOString(),
				}))}
			/>
			<SourceNotice className="pt-8 pb-10 mt-auto text-[var(--aside-muted)]" />
		</main>
	);
}
