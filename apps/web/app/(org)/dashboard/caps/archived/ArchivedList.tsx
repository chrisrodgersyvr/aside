"use client";

import type { Video } from "@cap/web-domain";
import { Effect } from "effect";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setVideosArchived } from "@/actions/videos/archive";
import { useEffectMutation, useRpcClient } from "@/lib/EffectRuntime";

type ArchivedItem = { id: Video.VideoId; name: string; archivedAt: string };

const buttonClass =
	"px-5 h-11 text-sm font-semibold leading-5 whitespace-nowrap rounded-full transition-colors hover:bg-[var(--aside-row-on)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]";

export function ArchivedList({ items }: { items: ArchivedItem[] }) {
	const router = useRouter();
	const rpc = useRpcClient();
	const [pending, startTransition] = useTransition();
	const [confirming, setConfirming] = useState<Video.VideoId | null>(null);

	const remove = useEffectMutation({
		mutationFn: (id: Video.VideoId) =>
			Effect.gen(function* () {
				yield* rpc.VideoDelete(id);
			}),
		onSuccess: () => {
			setConfirming(null);
			toast.success("Deleted");
			router.refresh();
		},
		onError: () => toast.error("Could not delete. Try again."),
	});

	const restore = (id: Video.VideoId) =>
		startTransition(async () => {
			try {
				await setVideosArchived({ videoIds: [id], archived: false });
				toast.success("Restored to your library");
				router.refresh();
			} catch {
				toast.error("Could not restore. Try again.");
			}
		});

	if (items.length === 0) {
		return (
			<div className="flex flex-col gap-6 items-start p-8 w-fit max-w-full bg-white rounded-3xl sm:p-12">
				<div className="flex flex-col gap-2">
					<p className="aside-library-display text-[28px] leading-8 tracking-[-0.02em]">
						Nothing archived.
					</p>
					<p className="max-w-sm text-base leading-6 text-[var(--aside-ink-soft)]">
						When you archive an aside it waits here, out of your library, until
						you restore it.
					</p>
				</div>
				<Link
					href="/dashboard/caps"
					className="aside-pill inline-flex items-center px-8 h-14 text-base font-bold rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2"
				>
					Back to library
				</Link>
			</div>
		);
	}

	return (
		<div className="flex flex-col p-2 w-full max-w-[720px] bg-white rounded-3xl">
			{items.map((item) => (
				<div
					key={item.id}
					className="flex flex-wrap gap-x-2 gap-y-1 items-center p-3 rounded-2xl sm:flex-nowrap sm:gap-4 hover:bg-[var(--aside-page)]/70"
				>
					<Link
						href={`/s/${item.id}`}
						className="flex-1 basis-full min-w-0 text-base sm:basis-auto font-semibold leading-6 truncate hover:underline underline-offset-4"
					>
						{item.name}
					</Link>
					<button
						type="button"
						className={buttonClass}
						disabled={pending}
						onClick={() => restore(item.id)}
					>
						Restore
					</button>
					{confirming === item.id ? (
						<button
							type="button"
							className={buttonClass}
							disabled={remove.isPending}
							onClick={() => remove.mutate(item.id)}
						>
							Delete for good
						</button>
					) : (
						<button
							type="button"
							className={buttonClass}
							onClick={() => setConfirming(item.id)}
						>
							Delete
						</button>
					)}
				</div>
			))}
		</div>
	);
}
