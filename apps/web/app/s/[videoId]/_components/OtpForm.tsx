"use client";

import { useMutation } from "@tanstack/react-query";
import { signIn } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

const CODE_LENGTH = 6;
const RESEND_WAIT_MS = 30_000;
const emptyCode = () => Array.from({ length: CODE_LENGTH }, () => "");

const OtpForm = ({
	email,
	onSignedIn,
	onChangeEmail,
}: {
	email: string;
	onSignedIn: () => void;
	onChangeEmail: () => void;
}) => {
	const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
	const [code, setCode] = useState<string[]>(emptyCode);
	const [message, setMessage] = useState<{
		text: string;
		tone: "error" | "info";
	} | null>(null);
	const [sentAt, setSentAt] = useState(() => Date.now());
	const [now, setNow] = useState(() => Date.now());
	const normalizedEmail = email.trim().toLowerCase();

	useEffect(() => {
		inputRefs.current[0]?.focus();
	}, []);

	useEffect(() => {
		if (now - sentAt >= RESEND_WAIT_MS) return;
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [now, sentAt]);

	const secondsLeft = Math.max(
		0,
		Math.ceil((RESEND_WAIT_MS - (now - sentAt)) / 1000),
	);

	const verify = useMutation({
		mutationFn: async (otp: string) => {
			await fetch(
				`/api/auth/callback/email?email=${encodeURIComponent(normalizedEmail)}&token=${encodeURIComponent(otp)}&callbackUrl=${encodeURIComponent("/dashboard")}`,
			);
			const session = await (await fetch("/api/auth/session")).json();
			if (!session?.user) throw new Error("That code did not work. Try again.");
		},
		onSuccess: onSignedIn,
		onError: (error) => {
			setCode(emptyCode());
			setMessage({
				text:
					error instanceof Error
						? error.message
						: "Something went wrong. Try again.",
				tone: "error",
			});
			inputRefs.current[0]?.focus();
		},
	});

	const resend = useMutation({
		mutationFn: async () => {
			const result = await signIn("email", {
				email: normalizedEmail,
				redirect: false,
			});
			if (result?.error) throw new Error("Could not send a new code yet.");
		},
		onSuccess: () => {
			setCode(emptyCode());
			setSentAt(Date.now());
			setNow(Date.now());
			setMessage({ text: "A new code is on its way.", tone: "info" });
			inputRefs.current[0]?.focus();
		},
		onError: (error) =>
			setMessage({
				text:
					error instanceof Error ? error.message : "Could not send a new code.",
				tone: "error",
			}),
	});

	const fill = (index: number, digits: string) => {
		const next = [...code];
		const chars = digits.slice(0, CODE_LENGTH - index).split("");
		chars.forEach((digit, offset) => {
			next[index + offset] = digit;
		});
		setCode(next);
		setMessage(null);
		const target = Math.min(index + chars.length, CODE_LENGTH - 1);
		inputRefs.current[target]?.focus();
		if (next.every(Boolean)) verify.mutate(next.join(""));
	};

	const busy = verify.isPending || verify.isSuccess;

	return (
		<div className="flex flex-col gap-5">
			<fieldset className="flex gap-2 justify-between sm:gap-3" disabled={busy}>
				<legend className="sr-only">6-digit code</legend>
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
						maxLength={CODE_LENGTH}
						value={digit}
						aria-label={`Digit ${index + 1}`}
						onChange={(event) => {
							const digits = event.target.value.replace(/\D/g, "");
							if (digits) fill(index, digits);
							else {
								const next = [...code];
								next[index] = "";
								setCode(next);
							}
						}}
						onKeyDown={(event) => {
							if (event.key === "Backspace" && !code[index] && index > 0) {
								inputRefs.current[index - 1]?.focus();
							}
							if (event.key === "ArrowLeft" && index > 0) {
								inputRefs.current[index - 1]?.focus();
							}
							if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
								inputRefs.current[index + 1]?.focus();
							}
						}}
						onPaste={(event) => {
							event.preventDefault();
							const pasted = event.clipboardData
								.getData("text")
								.replace(/\D/g, "");
							if (pasted) fill(0, pasted);
						}}
						className="aside-display flex-1 min-w-0 h-14 text-2xl text-center rounded-2xl bg-white shadow-[inset_0_0_0_1px_rgba(13,42,27,0.14)] text-[var(--aside-green)] caret-[var(--aside-green)] tabular-nums focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--aside-green)] disabled:opacity-60 sm:h-16 sm:text-3xl"
					/>
				))}
			</fieldset>

			<output
				aria-live="polite"
				className={`block min-h-5 text-sm ${message?.tone === "error" ? "text-[#9A2B1F]" : "text-[var(--aside-muted)]"}`}
			>
				{message?.text ?? ""}
			</output>

			<button
				type="button"
				onClick={() => verify.mutate(code.join(""))}
				disabled={code.some((digit) => !digit) || busy}
				className="aside-pill inline-flex justify-center items-center px-8 w-full h-14 text-base font-bold rounded-full bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-page)]"
			>
				{busy ? "Checking" : "Continue"}
			</button>

			<div className="flex gap-4 justify-between items-center text-sm">
				<button
					type="button"
					onClick={onChangeEmail}
					className="px-1 min-h-11 font-semibold underline underline-offset-4 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]"
				>
					Use a different email
				</button>
				<button
					type="button"
					onClick={() => resend.mutate()}
					disabled={resend.isPending || secondsLeft > 0}
					className="px-1 min-h-11 font-semibold underline underline-offset-4 rounded-sm disabled:no-underline disabled:text-[var(--aside-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]"
				>
					{secondsLeft > 0 ? (
						<span className="tabular-nums">Send again in {secondsLeft}s</span>
					) : resend.isPending ? (
						"Sending"
					) : (
						"Send a new code"
					)}
				</button>
			</div>
		</div>
	);
};

export default OtpForm;
