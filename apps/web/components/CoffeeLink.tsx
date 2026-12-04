import clsx from "clsx";
import { COFFEE_URL } from "@/lib/brand";

// One coffee link per page: the sign-in footer ("compact") and the library
// sidebar ("card"). Wherever Aside asks for money it credits Cap as well.

function SteamingCup({ className }: { className?: string }) {
	return (
		<span
			aria-hidden
			className={clsx(
				"aside-coffee-cup flex relative justify-center items-center rounded-full shrink-0 bg-[var(--aside-lime)]",
				className,
			)}
		>
			<svg
				aria-hidden
				viewBox="0 0 32 32"
				className="w-[62%] h-[62%]"
				fill="none"
			>
				<title>Coffee cup</title>
				<path
					className="aside-coffee-steam"
					d="M12 3c-1.6 1.6 1.6 3.2 0 4.8"
					stroke="#0D2A1B"
					strokeWidth="1.8"
					strokeLinecap="round"
				/>
				<path
					className="aside-coffee-steam aside-coffee-steam-2"
					d="M17 2c-1.6 1.6 1.6 3.2 0 4.8"
					stroke="#0D2A1B"
					strokeWidth="1.8"
					strokeLinecap="round"
				/>
				<path
					d="M6 11h17v7.5a7.5 7.5 0 0 1-7.5 7.5h-2A7.5 7.5 0 0 1 6 18.5V11Z"
					fill="#0D2A1B"
				/>
				<path
					d="M23 13.5h1.5a3.5 3.5 0 0 1 0 7H22.6"
					stroke="#0D2A1B"
					strokeWidth="2.2"
					strokeLinecap="round"
				/>
				<path
					d="M10 15.5c1.8 1 5.2 1 7 0"
					stroke="#C6F26E"
					strokeWidth="1.6"
					strokeLinecap="round"
				/>
			</svg>
		</span>
	);
}

export function CoffeeLink({
	variant,
	small = false,
	className,
}: {
	variant: "card" | "compact";
	// Compact only: about 80% size, for the top right corner of the sign-in page.
	small?: boolean;
	className?: string;
}) {
	if (variant === "compact") {
		return (
			<a
				href={COFFEE_URL}
				target="_blank"
				rel="noreferrer"
				className={clsx(
					"aside-coffee group inline-flex items-center self-start rounded-full transition-colors bg-[var(--aside-green)] text-[var(--aside-ink)] hover:bg-[#1c3d2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-page)]",
					small ? "gap-2.5 py-1.5 pr-4 pl-1.5" : "gap-3 py-2 pr-5 pl-2",
					className,
				)}
			>
				<SteamingCup className={small ? "size-7" : "size-9"} />
				<span className={small ? "text-xs leading-4" : "text-sm leading-5"}>
					<span className="font-bold">Aside runs on coffee.</span>{" "}
					<span className="text-[var(--aside-lime)] underline decoration-[rgba(198,242,110,0.45)] underline-offset-[3px] group-hover:decoration-[var(--aside-lime)]">
						Buy Chris a cup
					</span>
				</span>
			</a>
		);
	}

	return (
		<div className={clsx("flex flex-col gap-2", className)}>
			<a
				href={COFFEE_URL}
				target="_blank"
				rel="noreferrer"
				className="aside-coffee aside-grain group flex flex-col gap-4 p-5 rounded-2xl transition-[filter] bg-[var(--aside-green)] text-[var(--aside-ink)] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-page)]"
			>
				<SteamingCup className="size-12" />
				<span className="flex flex-col gap-1">
					<span className="aside-library-display text-xl leading-6 tracking-[-0.02em]">
						Aside runs on coffee.
					</span>
					<span className="text-sm leading-5 text-[#c9d6c2]">
						It's free, with no ads. If it saved you a meeting, buy Chris a cup.
					</span>
				</span>
				<span className="inline-flex gap-1.5 items-center self-start px-4 h-9 text-sm font-bold rounded-full bg-[var(--aside-lime)] text-[var(--aside-green)]">
					Buy a coffee
					<span
						aria-hidden
						className="transition-transform group-hover:translate-x-0.5"
					>
						&rarr;
					</span>
				</span>
			</a>
			<p className="px-1 text-xs leading-4 text-[var(--aside-muted)]">
				Built on{" "}
				<a
					href="https://github.com/CapSoftware/Cap"
					target="_blank"
					rel="noreferrer"
					className="underline underline-offset-2 hover:text-[var(--aside-green)]"
				>
					Cap
				</a>
				, the open source recorder.
			</p>
		</div>
	);
}
