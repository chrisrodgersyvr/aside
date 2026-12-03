"use client";

import type { ImageUpload, Video } from "@cap/web-domain";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import { useId, useState } from "react";
import { useCurrentUser } from "@/app/Layout/AuthContext";
import OtpForm from "./OtpForm";
import { ShareState, shareStateButtonClass } from "./ShareState";

const fieldClass =
	"px-5 w-full h-14 text-base leading-6 bg-white rounded-2xl outline-none transition-shadow shadow-[inset_0_0_0_1px_rgba(13,42,27,0.14)] placeholder:text-[#8a968c] focus:shadow-[inset_0_0_0_2px_var(--aside-green)] disabled:opacity-60";

const quietLinkClass =
	"inline-flex justify-center items-center px-2 min-h-11 text-sm font-semibold underline underline-offset-4 rounded-sm text-[var(--aside-green)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]";

function OwnerAction({
	user,
	ownerName,
	ownerEmail,
}: {
	user: boolean;
	ownerName?: string | null;
	ownerEmail?: string | null;
}) {
	if (!ownerEmail)
		return (
			<Link href={user ? "/" : "/login"} className={shareStateButtonClass}>
				Go to Aside
			</Link>
		);
	return (
		<>
			<a href={`mailto:${ownerEmail}`} className={shareStateButtonClass}>
				Email {ownerName ?? "the owner"}
			</a>
			{user && (
				<Link href="/" className={quietLinkClass}>
					Go to Aside
				</Link>
			)}
		</>
	);
}

type Step = { name: "email" } | { name: "code"; email: string };

function EmailCodeForm() {
	const router = useRouter();
	const emailId = useId();
	const errorId = useId();
	const [email, setEmail] = useState("");
	const [step, setStep] = useState<Step>({ name: "email" });
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (step.name === "code") {
		return (
			<div className="flex flex-col gap-5">
				<p className="text-base leading-6 text-[var(--aside-muted)]">
					We sent a 6-digit code to{" "}
					<strong className="font-semibold text-[var(--aside-green)]">
						{step.email}
					</strong>
					.
				</p>
				<OtpForm
					email={step.email}
					onSignedIn={() => router.refresh()}
					onChangeEmail={() => setStep({ name: "email" })}
				/>
			</div>
		);
	}

	return (
		<form
			className="flex flex-col gap-3 w-full"
			onSubmit={async (event) => {
				event.preventDefault();
				const normalized = email.trim().toLowerCase();
				if (!normalized) return;
				setLoading(true);
				setError(null);
				try {
					const res = await signIn("email", {
						email: normalized,
						redirect: false,
					});
					if (res?.ok && !res.error) {
						setStep({ name: "code", email: normalized });
					} else {
						setError(
							"Could not send the code. Check the address and try again.",
						);
					}
				} catch {
					setError("Could not send the code. Try again.");
				} finally {
					setLoading(false);
				}
			}}
		>
			<label
				htmlFor={emailId}
				className="text-sm font-semibold leading-5 text-[var(--aside-green)]"
			>
				Email address
			</label>
			<input
				id={emailId}
				type="email"
				required
				autoComplete="email"
				placeholder="you@example.com"
				value={email}
				disabled={loading}
				aria-describedby={error ? errorId : undefined}
				onChange={(event) => setEmail(event.target.value)}
				className={fieldClass}
			/>
			<output
				id={errorId}
				aria-live="polite"
				className="block min-h-5 text-sm text-[#9A2B1F]"
			>
				{error ?? ""}
			</output>
			<button
				type="submit"
				disabled={loading}
				className={shareStateButtonClass}
			>
				{loading ? "Sending" : "Email me a code"}
			</button>
		</form>
	);
}

type OwnerProps = {
	ownerName?: string | null;
	ownerEmail?: string | null;
	ownerImage?: ImageUpload.ImageUrl | null;
};

export function SignInRequiredState({ ownerName, ownerImage }: OwnerProps) {
	return (
		<ShareState
			person={ownerName}
			personImage={ownerImage}
			title="This aside is private"
			lede={
				ownerName
					? `If ${ownerName} sent it to you, enter your email and we will send you a code.`
					: "If someone sent it to you, enter your email and we will send you a code."
			}
		>
			<EmailCodeForm />
		</ShareState>
	);
}

export function NoAccessState({
	videoId,
	ownerName,
	ownerEmail,
	ownerImage,
}: OwnerProps & { videoId: Video.VideoId }) {
	const user = useCurrentUser();
	if (!user)
		return (
			<SignInRequiredState ownerName={ownerName} ownerImage={ownerImage} />
		);
	const who = ownerName ?? "the owner";
	return (
		<ShareState
			person={ownerName}
			personImage={ownerImage}
			title={`Ask ${who} for access`}
			lede={
				<>
					You are signed in as{" "}
					<strong className="font-semibold text-[var(--aside-green)]">
						{user.email}
					</strong>
					, and this aside was not shared with that address.
				</>
			}
		>
			<OwnerAction user ownerName={ownerName} ownerEmail={ownerEmail} />
			<button
				type="button"
				className={quietLinkClass}
				onClick={() => signOut({ callbackUrl: `/s/${videoId}` })}
			>
				Sign in with a different email
			</button>
		</ShareState>
	);
}

export function LinkExpiredState({
	ownerName,
	ownerEmail,
	ownerImage,
}: OwnerProps) {
	const user = useCurrentUser();
	return (
		<ShareState
			person={ownerName}
			personImage={ownerImage}
			title="This link has expired"
			lede={
				ownerName
					? `Ask ${ownerName} for a new one.`
					: "Ask the person who sent it for a new one."
			}
		>
			<OwnerAction
				user={!!user}
				ownerName={ownerName}
				ownerEmail={ownerEmail}
			/>
		</ShareState>
	);
}
