import type { ImageUpload } from "@cap/web-domain";
import Link from "next/link";
import type { ReactNode } from "react";
import { SignedImageUrl } from "@/components/SignedImageUrl";
import { SourceNotice } from "@/components/SourceNotice";
import { PRODUCT_NAME } from "@/lib/brand";

export function ShareState({
	title,
	lede,
	person,
	personImage,
	children,
}: {
	title: string;
	lede?: ReactNode;
	person?: string | null;
	personImage?: ImageUpload.ImageUrl | null;
	children?: ReactNode;
}) {
	const letter = person?.trim().charAt(0).toUpperCase();
	return (
		<main className="flex flex-col flex-1 lg:min-h-screen lg:flex-row bg-[var(--aside-page)] text-[var(--aside-green)]">
			<div className="relative lg:w-[52%] lg:shrink-0">
				<div className="aside-grain flex flex-col gap-10 justify-between px-6 pt-6 pb-24 h-full bg-[var(--aside-green)] text-[var(--aside-ink)] lg:gap-0 lg:px-16 lg:py-14 lg:min-h-screen">
					<Link
						href="/"
						className="aside-wordmark text-[40px] rounded-md lg:text-[48px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--aside-lime)]"
					>
						{PRODUCT_NAME.toLowerCase()}
					</Link>
					<h1 className="aside-display max-w-[12ch] text-[40px] leading-[42px] tracking-[-0.035em] text-balance lg:text-[72px] lg:leading-[72px] lg:tracking-[-0.04em]">
						{title}
					</h1>
				</div>
				<div
					aria-hidden
					className="flex justify-center items-center aside-face -bottom-14 right-6 size-28 lg:top-[40%] lg:-right-[130px] lg:bottom-auto lg:size-[260px]"
				>
					{personImage ? (
						<SignedImageUrl
							image={personImage}
							name={person ?? "Someone"}
							className="size-full rounded-full"
						/>
					) : letter ? (
						<span className="aside-display text-5xl text-[var(--aside-lime)] lg:text-[112px]">
							{letter}
						</span>
					) : (
						// biome-ignore lint/performance/noImgElement: static brand image
						<img src="/aside/face.svg" alt="" width={480} height={480} />
					)}
				</div>
			</div>
			<div className="flex flex-col flex-1 px-6 pt-20 pb-6 lg:px-16 lg:pt-14 lg:pb-8 lg:pl-44">
				<div className="flex flex-col flex-1 gap-8 justify-start mx-auto lg:justify-center w-full max-w-[440px] lg:mx-0">
					{lede && (
						<p className="text-xl leading-8 text-balance text-[var(--aside-green)]/80">
							{lede}
						</p>
					)}
					{children}
				</div>
				<SourceNotice className="pt-6 text-[var(--aside-muted)]" />
			</div>
		</main>
	);
}

export const shareStateButtonClass =
	"aside-pill inline-flex justify-center items-center px-8 w-full h-14 text-base font-bold leading-6 rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-page)]";
