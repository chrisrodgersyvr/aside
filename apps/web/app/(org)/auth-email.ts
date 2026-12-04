"use client";

import { signIn } from "next-auth/react";

const emailCodeCooldownMs = 30000;
const emailCodeRequestTimeoutMs = 20000;
export const NOT_INVITED_MESSAGE = "This email can't be used to sign in here.";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RequestEmailCodeOptions = {
	email: string;
	next: string | null;
};

export function getEmailCodeCooldownSeconds(lastEmailSentTime: number | null) {
	if (!lastEmailSentTime) return 0;

	const remainingMs = emailCodeCooldownMs - (Date.now() - lastEmailSentTime);
	return Math.max(0, Math.ceil(remainingMs / 1000));
}

export async function requestEmailCode({
	email,
	next,
}: RequestEmailCodeOptions) {
	const normalizedEmail = email.trim().toLowerCase();

	if (!normalizedEmail || !emailPattern.test(normalizedEmail)) {
		return { email: null, error: "Enter a valid email address." };
	}

	const response = await withTimeout(
		signIn("email", {
			email: normalizedEmail,
			redirect: false,
			...(next && next.length > 0 ? { callbackUrl: next } : {}),
		}),
		emailCodeRequestTimeoutMs,
	);

	if (response?.ok && !response?.error) {
		return { email: normalizedEmail, error: null };
	}

	// Open signup has no spots left and this email has no account or invite.
	if (response?.error === "AsideFull") {
		return { email: null, error: null, full: true as const };
	}

	if (response?.error === "SignupBlocked") {
		return { email: null, error: NOT_INVITED_MESSAGE };
	}

	if (response?.error === "DisposableEmail") {
		return {
			email: null,
			error: "Temporary email addresses can't be used here.",
		};
	}

	return {
		email: null,
		error:
			response?.error === "EmailSignin"
				? "Wait 30 seconds before asking for a new code."
				: "The code could not be sent. Try again in a minute.",
	};
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
	let timeoutId: ReturnType<typeof setTimeout> | undefined;

	const timeoutPromise = new Promise<never>((_, reject) => {
		timeoutId = setTimeout(() => {
			reject(new Error("Request timed out"));
		}, timeoutMs);
	});

	try {
		return await Promise.race([promise, timeoutPromise]);
	} finally {
		if (timeoutId) clearTimeout(timeoutId);
	}
}
