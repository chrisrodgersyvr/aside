import { serverEnv } from "@cap/env";
import { render } from "@react-email/render";
import { createTransport } from "nodemailer";
import type { JSXElementConstructor, ReactElement } from "react";

export const smtpConfigured = () => Boolean(serverEnv().SMTP_HOST);

let transport: ReturnType<typeof createTransport> | null = null;

const getTransport = () => {
	if (transport) return transport;
	const env = serverEnv();
	const port = Number(env.SMTP_PORT ?? 25);
	transport = createTransport({
		host: env.SMTP_HOST,
		port,
		secure: port === 465,
		auth: env.SMTP_USER
			? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" }
			: undefined,
	});
	return transport;
};

export async function sendSmtpEmail({
	email,
	subject,
	react,
	replyTo,
	fromOverride,
	attachments,
}: {
	email: string;
	subject: string;
	react: ReactElement<unknown, string | JSXElementConstructor<unknown>>;
	replyTo?: string;
	fromOverride?: string;
	attachments?: {
		filename: string;
		content: Buffer | string;
		contentType?: string;
		contentId?: string;
	}[];
}) {
	const env = serverEnv();
	const from =
		fromOverride ??
		env.EMAIL_FROM ??
		`Aside <no-reply@${env.SMTP_HOST ?? "localhost"}>`;
	try {
		const [html, text] = await Promise.all([
			render(react),
			render(react, { plainText: true }),
		]);
		const info = await getTransport().sendMail({
			from,
			to: email,
			replyTo,
			subject,
			html,
			text,
			attachments: attachments?.map(({ contentId, ...rest }) =>
				contentId ? { ...rest, cid: contentId } : rest,
			),
		});
		return { data: { id: String(info.messageId) }, error: null };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`[email] SMTP rejected email "${subject}":`, message);
		return { data: null, error: { name: "smtp_error", message } };
	}
}
