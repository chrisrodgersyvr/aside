"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import {
	AuthNotice,
	authPrimaryClass,
	authQuietClass,
} from "../_components/auth-frame";
import { getSafeNextPath } from "../safe-next";

const WRONG_CODE_MESSAGE = "That code is not right. Try again.";

export function VerifyOTPForm({
	email,
	next,
	lastSent,
	emailDeliveryConfigured = true,
}: {
	email: string;
	next?: string;
	lastSent?: string;
	emailDeliveryConfigured?: boolean;
}) {
	const [code, setCode] = useState(["", "", "", "", "", ""]);
	const [lastResendTime, setLastResendTime] = useState<number | null>(
		lastSent ? parseInt(lastSent, 10) : null,
	);
	const [error, setError] = useState<string | null>(null);
	const [status, setStatus] = useState<string | null>(null);
	const [now, setNow] = useState(() => Date.now());
	const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
	const router = useRouter();

	useEffect(() => {
		inputRefs.current[0]?.focus();
	}, []);

	const resendWaitSeconds = lastResendTime
		? Math.max(0, Math.ceil((30000 - (now - lastResendTime)) / 1000))
		: 0;

	useEffect(() => {
		if (resendWaitSeconds <= 0) return;
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [resendWaitSeconds]);

	const handleChange = (index: number, value: string) => {
		setError(null);
		if (value.length > 1) {
			const pastedCode = value.slice(0, 6).split("");
			const newCode = [...code];
			pastedCode.forEach((digit, i) => {
				if (index + i < 6) {
					newCode[index + i] = digit;
				}
			});
			setCode(newCode);

			const nextEmptyIndex = newCode.indexOf("");
			if (nextEmptyIndex !== -1) {
				inputRefs.current[nextEmptyIndex]?.focus();
			} else {
				inputRefs.current[5]?.focus();
			}

			if (newCode.every((d) => d)) handleVerify.mutate(newCode.join(""));
		} else {
			const newCode = [...code];
			newCode[index] = value;
			setCode(newCode);

			if (value && index < 5) {
				inputRefs.current[index + 1]?.focus();
			}
			if (newCode.every((d) => d)) handleVerify.mutate(newCode.join(""));
		}
	};

	const handleKeyDown = (
		index: number,
		e: React.KeyboardEvent<HTMLInputElement>,
	) => {
		if (e.key === "Backspace" && !code[index] && index > 0) {
			inputRefs.current[index - 1]?.focus();
		}
	};

	const normalizedEmail = email.toLowerCase();
	const getNextPath = () =>
		next ? getSafeNextPath(next, window.location.origin) : "/dashboard";

	const handleVerify = useMutation({
		mutationFn: async (pastedCode?: string) => {
			setError(null);
			const otpCode = pastedCode ?? code.join("");
			if (otpCode.length !== 6) throw "Enter the full 6-digit code";
			const nextPath = getNextPath();

			await fetch(
				`/api/auth/callback/email?email=${encodeURIComponent(normalizedEmail)}&token=${encodeURIComponent(otpCode)}&callbackUrl=${encodeURIComponent(nextPath)}`,
			);

			const sessionRes = await fetch("/api/auth/session");
			const session = await sessionRes.json();
			if (!session?.user) {
				setCode(["", "", "", "", "", ""]);
				throw WRONG_CODE_MESSAGE;
			}
		},
		onSuccess: async () => {
			const nextPath = getNextPath();
			router.refresh();
			router.replace(nextPath);
		},
		onError: (e) => {
			setStatus(null);
			setError(typeof e === "string" ? e : "Something went wrong. Try again.");
		},
	});

	const handleResend = useMutation({
		mutationFn: async () => {
			setError(null);
			if (resendWaitSeconds > 0) {
				throw `Wait ${resendWaitSeconds} seconds before asking for a new code.`;
			}

			const result = await signIn("email", {
				email: normalizedEmail,
				redirect: false,
			});

			if (result?.error) {
				throw "The code could not be sent. Wait 30 seconds and try again.";
			}
		},
		onSuccess: () => {
			setStatus(
				emailDeliveryConfigured
					? "A new code is on its way."
					: "A new code was printed to the server logs.",
			);
			setCode(["", "", "", "", "", ""]);
			inputRefs.current[0]?.focus();
			setLastResendTime(Date.now());
			setNow(Date.now());
		},
		onError: (e) => {
			setStatus(null);
			setError(typeof e === "string" ? e : "Something went wrong. Try again.");
		},
	});

	const isVerifying = handleVerify.isPending || handleVerify.isSuccess;
	const wrongCode = error === WRONG_CODE_MESSAGE;

	useEffect(() => {
		if (wrongCode && !isVerifying) inputRefs.current[0]?.focus();
	}, [wrongCode, isVerifying]);

	return (
		<div className="flex flex-col gap-6">
			<Link
				href="/login"
				className="inline-flex gap-1 items-center self-start px-3 -ml-3 min-h-11 text-sm font-semibold leading-5 rounded-full text-[var(--aside-ink-soft)] hover:text-[var(--aside-green)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
			>
				<span aria-hidden>&larr;</span> Use a different email
			</Link>
			<div className="flex flex-col gap-3">
				<h1 className="aside-display text-[44px] leading-[44px] tracking-[-0.04em] lg:text-[56px] lg:leading-[56px]">
					Enter your code
				</h1>
				{emailDeliveryConfigured ? (
					<p className="text-base leading-6 text-[var(--aside-muted)]">
						We sent a 6 digit code to{" "}
						<span className="font-semibold break-all text-[var(--aside-green)]">
							{normalizedEmail}
						</span>
						.
					</p>
				) : (
					<p className="text-base leading-6 text-[var(--aside-muted)]">
						Email is not configured on this server. The 6 digit code for{" "}
						{normalizedEmail} was printed to the server logs.
					</p>
				)}
			</div>

			{error && !wrongCode && <AuthNotice>{error}</AuthNotice>}
			{!error && status && <AuthNotice tone="info">{status}</AuthNotice>}

			<div className="flex gap-2 justify-between sm:gap-3">
				{code.map((digit, index) => (
					<input
						key={index.toString()}
						ref={(el) => {
							inputRefs.current[index] = el;
						}}
						type="text"
						inputMode="numeric"
						autoComplete={index === 0 ? "one-time-code" : "off"}
						pattern="[0-9]*"
						maxLength={1}
						aria-label={`Digit ${index + 1}`}
						value={digit}
						onChange={(e) =>
							handleChange(index, e.target.value.replace(/\D/g, ""))
						}
						onKeyDown={(e) => handleKeyDown(index, e)}
						onPaste={(e) => {
							e.preventDefault();
							const pastedData = e.clipboardData
								.getData("text")
								.replace(/\D/g, "");
							handleChange(0, pastedData);
						}}
						aria-invalid={wrongCode || undefined}
						className={`flex-1 min-w-0 h-16 text-2xl font-semibold text-center bg-white rounded-2xl transition-shadow focus:outline-none disabled:opacity-60 ${
							wrongCode
								? "shadow-[inset_0_0_0_2px_#8f2a16] focus:shadow-[inset_0_0_0_2px_#8f2a16]"
								: "focus:shadow-[inset_0_0_0_2px_var(--aside-green)]"
						} ${
							wrongCode ? "" : "shadow-[inset_0_0_0_1px_rgba(13,42,27,0.14)]"
						}`}
						disabled={isVerifying}
					/>
				))}
			</div>
			{wrongCode && (
				<p
					role="alert"
					className="-mt-3 text-[15px] font-medium leading-6 text-[#8f2a16]"
				>
					{WRONG_CODE_MESSAGE}
				</p>
			)}

			<button
				type="button"
				className={authPrimaryClass}
				onClick={() => handleVerify.mutate(code.join(""))}
				disabled={code.some((digit) => !digit) || isVerifying}
			>
				{isVerifying ? "Verifying" : "Verify code"}
			</button>

			<div className="flex gap-3 items-center text-sm leading-5 text-[var(--aside-muted)]">
				<span>Did not get it?</span>
				<button
					type="button"
					onClick={() => handleResend.mutate()}
					disabled={handleResend.isPending || resendWaitSeconds > 0}
					className={`${authQuietClass} -ml-1`}
				>
					{handleResend.isPending
						? "Sending"
						: resendWaitSeconds > 0
							? `Resend in ${resendWaitSeconds}s`
							: "Resend code"}
				</button>
			</div>
		</div>
	);
}
