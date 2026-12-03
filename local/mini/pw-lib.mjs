import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const require = createRequire(
	path.join(process.env.PW_DIR ?? path.join(os.homedir(), "aside-tools/pw"), "x.js"),
);
export const { chromium } = require("playwright");

export const BASE = process.env.BASE ?? "http://127.0.0.1:3100";
export const MAIL = process.env.MAIL ?? "http://127.0.0.1:8126";
const MEDIA = process.env.MEDIA_DIR ?? path.join(os.homedir(), "aside-tools/media");

export const launch = (extra = []) =>
	chromium.launch({
		channel: "chromium",
		headless: true,
		args: [
			"--use-fake-ui-for-media-stream",
			"--use-fake-device-for-media-stream",
			`--use-file-for-fake-video-capture=${MEDIA}/cam.y4m`,
			`--use-file-for-fake-audio-capture=${MEDIA}/speech.wav`,
			"--auto-select-desktop-capture-source=Entire screen",
			`--unsafely-treat-insecure-origin-as-secure=${BASE}`,
			...extra,
		],
	});

export const newContext = (browser, width = 1440, opts = {}) =>
	browser.newContext({
		viewport: { width, height: width >= 1000 ? 900 : 932 },
		deviceScaleFactor: width >= 1000 ? 1 : 2,
		permissions: ["camera", "microphone"],
		...opts,
	});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function latestMail(to, { after = 0, subject } = {}) {
	for (let i = 0; i < 40; i++) {
		const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}&limit=10`);
		const { messages = [] } = await res.json();
		const hit = messages.find(
			(m) => new Date(m.Created).getTime() >= after && (!subject || m.Subject.includes(subject)),
		);
		if (hit) return hit;
		await sleep(500);
	}
	throw new Error(`no mail for ${to}`);
}

export async function mailText(id) {
	const res = await fetch(`${MAIL}/api/v1/message/${id}`);
	return res.json();
}

export async function signIn(context, email) {
	const started = Date.now() - 1000;
	const csrf = await (await context.request.get(`${BASE}/api/auth/csrf`)).json();
	await context.request.post(`${BASE}/api/auth/signin/email`, {
		form: { csrfToken: csrf.csrfToken, email, callbackUrl: `${BASE}/dashboard/caps`, json: "true" },
	});
	const msg = await latestMail(email, { after: started });
	const full = await mailText(msg.ID);
	const code = /\b(\d{6})\b/.exec(`${msg.Subject} ${full.Text}`)?.[1];
	if (!code) throw new Error("no code in mail");
	const res = await context.request.get(
		`${BASE}/api/auth/callback/email?email=${encodeURIComponent(email)}&token=${code}&callbackUrl=${encodeURIComponent("/dashboard/caps")}`,
		{ maxRedirects: 0 },
	);
	return { code, status: res.status(), location: res.headers().location };
}

import fs from "node:fs";

export async function session(context, email) {
	const file = `/tmp/aside-session-${email}.json`;
	try {
		const saved = JSON.parse(fs.readFileSync(file, "utf8"));
		if (Date.now() - saved.at < 6 * 3600 * 1000) {
			await context.addCookies(saved.cookies);
			return;
		}
	} catch {}
	await signIn(context, email);
	fs.writeFileSync(file, JSON.stringify({ at: Date.now(), cookies: await context.cookies() }));
}
