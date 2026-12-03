import { serverEnv } from "@cap/env";
import type { JSXElementConstructor, ReactElement } from "react";
import { Resend } from "resend";
import { sendSmtpEmail, smtpConfigured } from "./smtp.ts";

export const resend = () =>
	serverEnv().RESEND_API_KEY ? new Resend(serverEnv().RESEND_API_KEY) : null;

export const EMAIL_NOT_CONFIGURED_MESSAGE = "Email (Resend) is not configured";

export type EmailDeliveryStatus =
	| { configured: true }
	| { configured: false; reason: string };

export function getEmailDeliveryStatus(): EmailDeliveryStatus {
	const env = serverEnv();
	if (!env.RESEND_API_KEY && smtpConfigured()) return { configured: true };
	if (!env.RESEND_API_KEY) {
		return {
			configured: false,
			reason: `${EMAIL_NOT_CONFIGURED_MESSAGE}: RESEND_API_KEY is not set`,
		};
	}
	if (!env.RESEND_FROM_DOMAIN?.trim()) {
		return {
			configured: false,
			reason: `${EMAIL_NOT_CONFIGURED_MESSAGE}: RESEND_FROM_DOMAIN is not set`,
		};
	}
	return { configured: true };
}

export const isEmailDeliveryConfigured = () =>
	getEmailDeliveryStatus().configured;

let warnedEmailNotConfigured = false;

function warnEmailNotConfigured(reason: string) {
	if (warnedEmailNotConfigured) return;
	warnedEmailNotConfigured = true;
	console.warn(
		`[email] ${reason}. Emails will not be sent; login codes are printed to the server log instead.`,
	);
}

export type SendEmailResult =
	| { data: { id: string } | null; error: null }
	| { data: null; error: { name: string; message: string } };

export const sendEmail = async ({
	email,
	subject,
	react,
	test,
	replyTo,
	fromOverride,
	attachments,
}: {
	email: string;
	subject: string;
	react: ReactElement<unknown, string | JSXElementConstructor<unknown>>;
	test?: boolean;
	replyTo?: string;
	fromOverride?: string;
	attachments?: {
		filename: string;
		content: Buffer | string;
		contentType?: string;
		contentId?: string;
	}[];
}): Promise<SendEmailResult | undefined> => {
	const env = serverEnv();
	const r = resend();
	if (!env.RESEND_API_KEY && smtpConfigured()) {
		return sendSmtpEmail({
			email: test ? "delivered@example.test" : email,
			subject,
			react,
			replyTo,
			fromOverride,
			attachments,
		});
	}
	if (!env.RESEND_API_KEY || !r) {
		const reason = `${EMAIL_NOT_CONFIGURED_MESSAGE}: RESEND_API_KEY is not set`;
		warnEmailNotConfigured(reason);
		return {
			data: null,
			error: { name: "email_not_configured", message: reason },
		};
	}

	const from =
		fromOverride ??
		(env.RESEND_FROM_DOMAIN?.trim()
			? `Aside <auth@${env.RESEND_FROM_DOMAIN.trim()}>`
			: undefined);
	if (!from?.includes("@")) {
		const reason = `${EMAIL_NOT_CONFIGURED_MESSAGE}: RESEND_FROM_DOMAIN is not set`;
		warnEmailNotConfigured(reason);
		return {
			data: null,
			error: { name: "email_not_configured", message: reason },
		};
	}

	const result = await r.emails.send({
		from,
		to: test ? "delivered@resend.dev" : email,
		subject,
		react,
		replyTo,
		attachments: attachments?.map(({ contentId: _contentId, ...rest }) => rest),
	});

	if (result.error) {
		console.error(
			`[email] Resend rejected email "${subject}" from ${from}:`,
			result.error.message,
		);
		return {
			data: null,
			error: { name: result.error.name, message: result.error.message },
		};
	}

	return { data: result.data, error: null };
};
