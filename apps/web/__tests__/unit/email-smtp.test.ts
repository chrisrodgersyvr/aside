import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	env: {} as Record<string, string | undefined>,
	sendMail: vi.fn(),
}));

vi.mock("@cap/env", () => ({
	serverEnv: () => mocks.env,
	buildEnv: {},
}));

vi.mock("nodemailer", () => ({
	createTransport: () => ({ sendMail: mocks.sendMail }),
}));

import { getEmailDeliveryStatus, sendEmail } from "@cap/database/emails/config";

describe("SMTP email fallback", () => {
	beforeEach(() => {
		mocks.sendMail.mockReset();
		for (const key of Object.keys(mocks.env)) delete mocks.env[key];
	});

	it("counts SMTP as configured when Resend is not set", () => {
		mocks.env.SMTP_HOST = "127.0.0.1";
		expect(getEmailDeliveryStatus().configured).toBe(true);
	});

	it("sends through SMTP with the configured sender", async () => {
		mocks.env.SMTP_HOST = "127.0.0.1";
		mocks.env.SMTP_PORT = "1125";
		mocks.env.EMAIL_FROM = "Video <no-reply@video.localhost>";
		mocks.sendMail.mockResolvedValue({ messageId: "abc" });

		const result = await sendEmail({
			email: "chris@video.localhost",
			subject: "Your login code",
			react: createElement("p", null, "123456"),
		});

		expect(result).toEqual({ data: { id: "abc" }, error: null });
		const sent = mocks.sendMail.mock.calls[0]?.[0];
		expect(sent.from).toBe("Video <no-reply@video.localhost>");
		expect(sent.to).toBe("chris@video.localhost");
		expect(sent.html).toContain("123456");
	});

	it("still reports Resend missing when neither is set", () => {
		expect(getEmailDeliveryStatus().configured).toBe(false);
	});
});
