"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@cap/ui";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { Suspense, useEffect, useRef, useState } from "react";
import { type CurrentUser, useCurrentUser } from "@/app/Layout/AuthContext";
import { SignedImageUrl } from "@/components/SignedImageUrl";
import { CONTACT_EMAIL, PRODUCT_NAME } from "@/lib/brand";

const LIBRARY_PATH = "/dashboard/caps";
const SEARCH_ICON = "/aside/icons/search.svg";

type TopBarUser = Pick<CurrentUser, "name" | "imageUrl">;

export type AsideTopBarProps = {
	variant?: "member" | "guest";
	user?: TopBarUser | null;
};

const headerClass =
	"flex flex-wrap gap-y-3 justify-between items-center px-4 py-4 sm:px-12 sm:py-6";

const Logo = ({ href }: { href: string }) => (
	<Link
		href={href}
		className="aside-library-display text-[32px] leading-[40px] tracking-[-0.04em] text-[#0D2A1B] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
	>
		{PRODUCT_NAME.toLowerCase()}
	</Link>
);

export function AsideTopBar({ variant = "member", user }: AsideTopBarProps) {
	if (variant === "guest") {
		return (
			<header className={headerClass}>
				<Logo href="/" />
			</header>
		);
	}
	return (
		<Suspense
			fallback={
				<header className={headerClass}>
					<Logo href={LIBRARY_PATH} />
				</header>
			}
		>
			<MemberTopBar user={user} />
		</Suspense>
	);
}

function MemberTopBar({ user }: { user?: TopBarUser | null }) {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const sessionUser = useCurrentUser();
	const person = user ?? sessionUser;
	const onLibrary = pathname === LIBRARY_PATH;

	return (
		<header className={headerClass}>
			<Logo href={LIBRARY_PATH} />
			<div
				className={
					onLibrary
						? "flex gap-6 items-center sm:order-none order-last w-full sm:w-auto"
						: "flex gap-2 items-center"
				}
			>
				{onLibrary ? (
					<SearchBox query={searchParams.get("q") ?? ""} />
				) : (
					<Link
						href={LIBRARY_PATH}
						className="inline-flex items-center px-3 h-11 text-sm font-medium leading-5 rounded-full transition-colors text-[var(--aside-muted)] hover:text-[var(--aside-green)] hover:bg-[#e6ebdf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
					>
						Library
					</Link>
				)}
				{person && (
					<div className={onLibrary ? "hidden sm:block" : undefined}>
						<AccountMenu user={person} />
					</div>
				)}
			</div>
			{onLibrary && person && (
				<div className="sm:hidden">
					<AccountMenu user={person} />
				</div>
			)}
		</header>
	);
}

function SearchBox({ query }: { query: string }) {
	const router = useRouter();
	const pathname = usePathname();
	const [value, setValue] = useState(query);
	const lastPushed = useRef(query);

	useEffect(() => {
		setValue(query);
		lastPushed.current = query;
	}, [query]);

	useEffect(() => {
		const next = value.trim();
		if (next === lastPushed.current) return;
		const timer = setTimeout(() => {
			lastPushed.current = next;
			const params = new URLSearchParams(window.location.search);
			if (next) params.set("q", next);
			else params.delete("q");
			const qs = params.toString();
			router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
		}, 250);
		return () => clearTimeout(timer);
	}, [value, pathname, router]);

	return (
		<label className="flex gap-2 items-center px-4 w-full h-11 rounded-full bg-[#e6ebdf] sm:w-[320px] focus-within:ring-2 focus-within:ring-[var(--aside-green)]">
			{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
			<img src={SEARCH_ICON} alt="" width={16} height={16} />
			<input
				type="search"
				value={value}
				onChange={(event) => setValue(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Escape") setValue("");
				}}
				placeholder="Search titles"
				aria-label="Search titles"
				className="flex-1 min-w-0 text-sm leading-5 bg-transparent border-none outline-none placeholder:text-[var(--aside-muted)] text-[var(--aside-green)] [&::-webkit-search-cancel-button]:hidden"
			/>
		</label>
	);
}

function AccountMenu({ user }: { user: TopBarUser }) {
	const [open, setOpen] = useState(false);
	const name = user.name ?? "You";
	const itemClass =
		"flex items-center px-3 w-full min-h-11 text-sm leading-5 text-left rounded-lg transition-colors text-[var(--aside-green)] hover:bg-[var(--aside-row-on)] focus-visible:bg-[var(--aside-row-on)] focus-visible:outline-none";
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					className="flex gap-2 items-center pr-3 pl-1.5 h-11 rounded-full transition-colors hover:bg-[#e6ebdf] data-[state=open]:bg-[#e6ebdf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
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
				className="p-1.5 w-64 bg-white rounded-xl border border-[#e6ebdf] shadow-[0_12px_32px_-12px_rgba(13,42,27,0.25)]"
			>
				<Link
					href="/dashboard/settings/account"
					className={itemClass}
					onClick={() => setOpen(false)}
				>
					Settings
				</Link>
				<a
					href={`mailto:${CONTACT_EMAIL}`}
					className={itemClass}
					onClick={() => setOpen(false)}
				>
					Request a feature or get help
				</a>
				<Link
					href="/privacy"
					className={itemClass}
					onClick={() => setOpen(false)}
				>
					Privacy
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
	);
}
