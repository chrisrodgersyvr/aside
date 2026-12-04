import type { ReactNode } from "react";
import { CoffeeLink } from "@/components/CoffeeLink";
import { RotatingPortraits } from "@/components/RotatingPortraits";
import { SourceNotice } from "@/components/SourceNotice";
import { CONTACT_EMAIL, PRODUCT_NAME } from "@/lib/brand";
import { AuthChat } from "./auth-chat";

export const authInputClass =
	"px-5 w-full h-14 text-base leading-6 bg-white rounded-2xl outline-none transition-shadow shadow-[inset_0_0_0_1px_rgba(13,42,27,0.14)] placeholder:text-[#8a968c] focus:shadow-[inset_0_0_0_2px_var(--aside-green)] disabled:opacity-60";

export const authPrimaryClass =
	"aside-pill inline-flex justify-center items-center px-8 w-full h-14 text-base font-bold leading-6 rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 disabled:bg-[var(--aside-lime)]/55 disabled:text-[var(--aside-green)]/60 disabled:hover:brightness-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-page)]";

export const authQuietClass =
	"aside-pill inline-flex justify-center items-center px-4 h-11 text-sm font-semibold leading-5 rounded-full transition-colors text-[var(--aside-green)] hover:bg-[#e6ebdf] disabled:text-[var(--aside-ink-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]";

export function AuthNotice({
	children,
	tone = "error",
}: {
	children: ReactNode;
	tone?: "error" | "info";
}) {
	return (
		<p
			role={tone === "error" ? "alert" : "status"}
			className={`px-5 py-4 text-[15px] leading-6 rounded-2xl ${
				tone === "error"
					? "bg-[#f6e4df] text-[#6e2418]"
					: "bg-[var(--aside-row-on)] text-[var(--aside-green)]"
			}`}
		>
			{children}
		</p>
	);
}

export function AuthFrame({
	children,
	headline,
	compact = false,
	showCoffee = false,
}: {
	children: ReactNode;
	headline?: string;
	compact?: boolean;
	showCoffee?: boolean;
}) {
	return (
		<div
			className={`relative flex flex-col lg:min-h-screen lg:flex-row ${compact ? "" : "min-h-screen"} bg-[var(--aside-page)] text-[var(--aside-green)]`}
		>
			<div className="relative lg:w-[48%] lg:shrink-0">
				<div className="aside-grain flex flex-col gap-8 justify-between px-6 pt-6 pb-24 h-full bg-[var(--aside-green)] text-[var(--aside-ink)] lg:gap-0 lg:px-16 lg:py-14 lg:min-h-screen">
					<span className="aside-wordmark text-[40px] lg:text-[48px]">
						{PRODUCT_NAME.toLowerCase()}
					</span>
					{headline ? null : <AuthChat />}
					{headline ? (
						<h1 className="aside-display max-w-[13ch] text-[36px] leading-[38px] tracking-[-0.035em] lg:max-w-[13ch] lg:text-[72px] lg:leading-[72px] lg:tracking-[-0.04em]">
							{headline}
						</h1>
					) : (
						<p className="aside-display max-w-[11ch] text-[36px] leading-[38px] tracking-[-0.035em] lg:max-w-[12ch] lg:text-[72px] lg:leading-[72px] lg:tracking-[-0.04em]">
							Send video walkthroughs{" "}
							<span className="whitespace-nowrap">to anyone</span>{" "}
							<span className="whitespace-nowrap text-[var(--aside-lime)]">
								with a link.
							</span>
						</p>
					)}
				</div>
				<div className="aside-face -bottom-14 right-6 size-28 lg:top-[40%] lg:-right-[100px] lg:bottom-auto lg:size-[200px] 2xl:-right-[130px] 2xl:size-[260px]">
					<RotatingPortraits
						fallback={
							// biome-ignore lint/performance/noImgElement: static brand image
							<img src="/aside/face.jpg" alt="" width={480} height={480} />
						}
					/>
				</div>
			</div>
			{showCoffee && (
				<div className="hidden absolute top-6 right-8 z-10 lg:block">
					<CoffeeLink variant="compact" small />
				</div>
			)}
			<div className="flex flex-col flex-1 px-6 pt-20 pb-6 lg:px-16 lg:pt-14 lg:pb-8 lg:pl-48 2xl:pl-60">
				<div className="flex flex-col flex-1 justify-start py-6 mx-auto w-full max-w-[440px] lg:justify-center lg:py-10 lg:mx-0">
					{children}
				</div>
				<div className="flex flex-col gap-4 pt-6">
					{showCoffee && (
						<div className="flex lg:hidden">
							<CoffeeLink variant="compact" />
						</div>
					)}
					<div className="flex flex-wrap gap-x-4 gap-y-1 items-baseline text-[var(--aside-muted)]">
						<SourceNotice />
						<a
							href={`mailto:${CONTACT_EMAIL}`}
							className="text-sm leading-5 underline underline-offset-2 hover:text-[var(--aside-green)]"
						>
							Request a feature or get help
						</a>
						<a
							href="/privacy"
							className="text-sm leading-5 underline underline-offset-2 hover:text-[var(--aside-green)]"
						>
							Privacy
						</a>
					</div>
				</div>
			</div>
		</div>
	);
}
