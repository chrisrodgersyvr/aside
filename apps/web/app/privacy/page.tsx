import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SourceNotice } from "@/components/SourceNotice";
import { CONTACT_EMAIL, PRODUCT_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy" };

// Every statement here must stay true of how Aside actually runs. Change the
// page when the setup changes (a new provider, backups, a new host).

function Part({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-3">
			<h2 className="aside-library-display text-2xl leading-8 tracking-[-0.02em]">
				{title}
			</h2>
			<div className="flex flex-col gap-3 text-base leading-7 text-[var(--aside-ink-soft)]">
				{children}
			</div>
		</section>
	);
}

export default function PrivacyPage() {
	return (
		<div className="flex flex-col min-h-screen bg-[var(--aside-page)] text-[var(--aside-green)]">
			<header className="px-4 py-4 sm:px-12 sm:py-6">
				<Link
					href="/"
					className="aside-library-display text-[32px] leading-[40px] tracking-[-0.04em] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
				>
					{PRODUCT_NAME.toLowerCase()}
				</Link>
			</header>
			<main className="flex flex-col flex-1 gap-10 px-4 pb-16 mx-auto w-full max-w-[680px] sm:px-0">
				<div className="flex flex-col gap-4 p-6 rounded-3xl aside-grain bg-[var(--aside-green)] text-[var(--aside-ink)] sm:p-10">
					<h1 className="aside-display text-[40px] leading-[42px] tracking-[-0.035em] sm:text-[56px] sm:leading-[56px]">
						Privacy, in plain words
					</h1>
					<p className="text-lg font-semibold leading-7 text-[var(--aside-lime)]">
						Aside is a small app run by one person, Chris Rodgers.
					</p>
				</div>
				<Part title="What we keep">
					<p>
						Your email address, so you can sign in. The videos you record or
						upload, and their transcripts. Basic logs, like when you signed in,
						to keep things running.
					</p>
				</Part>
				<Part title="Who can see your videos">
					<p>
						Only the people you share them with. A link set to anyone with the
						link works for whoever has it, so share it with care. Keep a video
						private and nobody else sees it.
					</p>
					<p>
						Chris runs the server, so he could technically open a video. He
						won't, unless you ask him for help with one.
					</p>
				</Part>
				<Part title="Where it lives">
					<p>
						Aside runs on a small server Chris looks after, not on a big cloud
						platform.
					</p>
				</Part>
				<Part title="Who else touches it">
					<p>
						Sign-in codes and invites are sent by email through Resend. Visits
						to sendaside.com pass through Cloudflare, which carries the
						connection to the server. Transcripts are made on Aside's own
						server, so your audio never goes to an outside service.
					</p>
				</Part>
				<Part title="Deleting">
					<p>
						Delete a video anytime and it's gone. Want your account gone too?
						Email{" "}
						<a
							href={`mailto:${CONTACT_EMAIL}`}
							className="font-semibold underline underline-offset-2 text-[var(--aside-green)]"
						>
							{CONTACT_EMAIL}
						</a>
						.
					</p>
				</Part>
				<p className="text-lg font-semibold leading-7">
					We don't sell your data, show ads, or use your videos to train AI.
				</p>
			</main>
			<footer className="px-4 pb-10 sm:px-12">
				<SourceNotice className="text-[var(--aside-muted)]" />
			</footer>
		</div>
	);
}
