"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@cap/ui";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { useCurrentUser } from "@/app/Layout/AuthContext";
import { SignedImageUrl } from "@/components/SignedImageUrl";
import { PRODUCT_NAME } from "@/lib/brand";

const LIBRARY_PATH = "/dashboard/caps";

export const logoClass =
	"aside-library-display text-[#0D2A1B] text-[32px] leading-[40px] tracking-[-0.04em] rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--aside-green)]";

const itemClass =
	"flex items-center px-3 py-2 w-full min-h-11 text-sm leading-5 text-left rounded-lg transition-colors text-[var(--aside-green)] hover:bg-[var(--aside-page)]";

export function ShareTopBar() {
	const user = useCurrentUser();
	const [open, setOpen] = useState(false);
	const name = user?.name ?? "You";

	return (
		<header className="flex justify-between items-center px-4 py-4 sm:px-12 sm:py-6">
			<Link href={user ? LIBRARY_PATH : "/"} className={logoClass}>
				{PRODUCT_NAME.toLowerCase()}
			</Link>
			{user && (
				<div className="flex gap-6 items-center">
					<Link
						href={LIBRARY_PATH}
						className="inline-flex items-center px-2 -mx-2 min-h-11 text-sm font-medium leading-5 text-[var(--aside-muted)] transition-colors hover:text-[var(--aside-green)]"
					>
						Library
					</Link>
					<Popover open={open} onOpenChange={setOpen}>
						<PopoverTrigger asChild>
							<button
								type="button"
								className="flex gap-2 items-center py-1 pr-2 pl-1 -my-1 rounded-full transition-colors hover:bg-[#e6ebdf] data-[state=open]:bg-[#e6ebdf]"
							>
								<SignedImageUrl
									image={user.imageUrl}
									name={name}
									className="size-8 shrink-0"
									letterClass="text-sm"
								/>
								<span className="text-sm font-semibold leading-5 truncate max-w-[160px]">
									{name}
								</span>
							</button>
						</PopoverTrigger>
						<PopoverContent
							align="end"
							className="p-1 w-48 bg-white rounded-xl border border-[#e6ebdf] shadow-[0_12px_32px_-12px_rgba(13,42,27,0.25)]"
						>
							<Link
								href="/dashboard/settings/account"
								className={itemClass}
								onClick={() => setOpen(false)}
							>
								Settings
							</Link>
							<Link
								href="/dashboard/caps/archived"
								className={itemClass}
								onClick={() => setOpen(false)}
							>
								Archived
							</Link>
							<button
								type="button"
								className={itemClass}
								onClick={() => {
									setOpen(false);
									signOut({ callbackUrl: "/login" });
								}}
							>
								Sign out
							</button>
						</PopoverContent>
					</Popover>
				</div>
			)}
		</header>
	);
}
