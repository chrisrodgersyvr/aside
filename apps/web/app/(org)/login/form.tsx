"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { joinWaitlist } from "@/actions/aside/waitlist";
import {
	AuthNotice,
	authInputClass,
	authPrimaryClass,
	authQuietClass,
} from "../_components/auth-frame";
import {
	getEmailCodeCooldownSeconds,
	NOT_INVITED_MESSAGE,
	requestEmailCode,
} from "../auth-email";
import { getSafeNextPath } from "../safe-next";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm({ full = false }: { full?: boolean }) {
	const searchParams = useSearchParams();
	const [email, setEmail] = useState(
		() => searchParams?.get("email")?.trim().toLowerCase() ?? "",
	);
	const [view, setView] = useState<"signin" | "waitlist">(() =>
		searchParams?.get("error") === "AsideFull" ? "waitlist" : "signin",
	);

	if (view === "waitlist") {
		return (
			<WaitlistForm
				email={email}
				setEmail={setEmail}
				onSignIn={() => setView("signin")}
			/>
		);
	}
	return (
		<SignInForm
			full={full}
			email={email}
			setEmail={setEmail}
			onFull={() => setView("waitlist")}
		/>
	);
}

function SignInForm({
	full,
	email,
	setEmail,
	onFull,
}: {
	full: boolean;
	email: string;
	setEmail: (email: string) => void;
	onFull: () => void;
}) {
	const searchParams = useSearchParams();
	const router = useRouter();
	const next = searchParams?.get("next");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(
		searchParams?.get("error") === "SignupBlocked" ? NOT_INVITED_MESSAGE : null,
	);
	const [lastEmailSentTime, setLastEmailSentTime] = useState<number | null>(
		null,
	);
	const emailInputId = useId();

	return (
		<form
			noValidate
			onSubmit={async (event) => {
				event.preventDefault();

				const remainingSeconds = getEmailCodeCooldownSeconds(lastEmailSentTime);
				if (remainingSeconds > 0) {
					setError(
						`Wait ${remainingSeconds} seconds before asking for a new code.`,
					);
					return;
				}

				setError(null);
				setLoading(true);
				try {
					const nextPath = next
						? getSafeNextPath(next, window.location.origin)
						: null;
					const result = await requestEmailCode({ email, next: nextPath });
					if ("full" in result && result.full) {
						onFull();
						return;
					}
					if (result.error) setError(result.error);
					if (!result.email) return;

					const sentAt = Date.now();
					setLastEmailSentTime(sentAt);
					const params = new URLSearchParams({
						email: result.email,
						...(nextPath && { next: nextPath }),
						lastSent: sentAt.toString(),
					});
					router.push(`/verify-otp?${params.toString()}`);
				} catch {
					setError("Sending the code took too long. Try again.");
				} finally {
					setLoading(false);
				}
			}}
			className="flex flex-col gap-6"
		>
			<div className="flex flex-col gap-3">
				<h1 className="aside-display text-[44px] leading-[44px] tracking-[-0.04em] lg:text-[56px] lg:leading-[56px]">
					Sign in
				</h1>
				<p className="text-base leading-6 text-[var(--aside-muted)]">
					{full
						? "Enter your email and we'll send you a 6 digit code."
						: "Enter your email and we'll send you a 6 digit code. New here? The same code signs you up."}
				</p>
			</div>
			{full && !error && (
				<AuthNotice tone="info">
					Aside is full for new people right now.{" "}
					<button
						type="button"
						onClick={onFull}
						className="font-semibold underline underline-offset-2"
					>
						Join the waitlist
					</button>
				</AuthNotice>
			)}
			{error && <AuthNotice>{error}</AuthNotice>}
			<div className="flex flex-col gap-2">
				<label htmlFor={emailInputId} className="text-sm font-semibold">
					Email
				</label>
				<input
					id={emailInputId}
					name="email"
					type="email"
					autoComplete="email"
					required
					placeholder="you@example.com"
					value={email}
					disabled={loading}
					onChange={(event) => setEmail(event.target.value.toLowerCase())}
					className={authInputClass}
				/>
			</div>
			<button type="submit" disabled={loading} className={authPrimaryClass}>
				{loading ? "Sending code" : "Send code"}
			</button>
		</form>
	);
}

function WaitlistForm({
	email,
	setEmail,
	onSignIn,
}: {
	email: string;
	setEmail: (email: string) => void;
	onSignIn: () => void;
}) {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [joined, setJoined] = useState<string | null>(null);
	const emailInputId = useId();

	if (joined) {
		return (
			<div className="flex flex-col gap-6">
				<div className="flex flex-col gap-3">
					<h1 className="aside-display text-[44px] leading-[44px] tracking-[-0.04em] lg:text-[56px] lg:leading-[56px]">
						You're on the list.
					</h1>
					<p className="text-base leading-6 text-[var(--aside-muted)]">
						We'll email <span className="font-semibold">{joined}</span> when a
						spot opens.
					</p>
				</div>
				<button
					type="button"
					onClick={onSignIn}
					className={`${authQuietClass} self-start -ml-4`}
				>
					Back to sign in
				</button>
			</div>
		);
	}

	return (
		<form
			noValidate
			onSubmit={async (event) => {
				event.preventDefault();
				const normalized = email.trim().toLowerCase();
				if (!emailPattern.test(normalized)) {
					setError("Enter a valid email address.");
					return;
				}
				setError(null);
				setLoading(true);
				try {
					const result = await joinWaitlist(normalized);
					if (result.ok) setJoined(normalized);
					else setError(result.error);
				} catch {
					setError("That didn't go through. Try again in a minute.");
				} finally {
					setLoading(false);
				}
			}}
			className="flex flex-col gap-6"
		>
			<div className="flex flex-col gap-3">
				<h1 className="aside-display text-[44px] leading-[44px] tracking-[-0.04em] lg:text-[56px] lg:leading-[56px]">
					Aside is full for now.
				</h1>
				<p className="text-base leading-6 text-[var(--aside-muted)]">
					Leave your email and we'll let you in when a spot opens.
				</p>
			</div>
			{error && <AuthNotice>{error}</AuthNotice>}
			<div className="flex flex-col gap-2">
				<label htmlFor={emailInputId} className="text-sm font-semibold">
					Email
				</label>
				<input
					id={emailInputId}
					name="email"
					type="email"
					autoComplete="email"
					required
					placeholder="you@example.com"
					value={email}
					disabled={loading}
					onChange={(event) => setEmail(event.target.value.toLowerCase())}
					className={authInputClass}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<button type="submit" disabled={loading} className={authPrimaryClass}>
					{loading ? "Adding you" : "Join the waitlist"}
				</button>
				<button
					type="button"
					onClick={onSignIn}
					className={`${authQuietClass} self-center`}
				>
					Already have an account? Sign in
				</button>
			</div>
		</form>
	);
}
