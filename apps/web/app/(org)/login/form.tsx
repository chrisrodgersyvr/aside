"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import {
	AuthNotice,
	authInputClass,
	authPrimaryClass,
} from "../_components/auth-frame";
import {
	getEmailCodeCooldownSeconds,
	NOT_INVITED_MESSAGE,
	requestEmailCode,
} from "../auth-email";
import { getSafeNextPath } from "../safe-next";

export function LoginForm() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const next = searchParams?.get("next");
	const [email, setEmail] = useState(
		() => searchParams?.get("email")?.trim().toLowerCase() ?? "",
	);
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
					Aside is invite only. Enter your email and we will send you a 6 digit
					code.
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
			<button type="submit" disabled={loading} className={authPrimaryClass}>
				{loading ? "Sending code" : "Send code"}
			</button>
		</form>
	);
}
