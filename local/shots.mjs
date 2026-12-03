import { chromium } from "playwright";
import fs from "node:fs";

const [, , token, outDir, faceY4m, videoId] = process.argv;
const BASE = "http://localhost:3100";
const widths = [1440, 430];

const browser = await chromium.launch({
	channel: "chrome",
	headless: true,
	args: [
		"--use-fake-ui-for-media-stream",
		"--use-fake-device-for-media-stream",
		`--use-file-for-fake-video-capture=${faceY4m}`,
	],
});

const dismissPasskey = async (page) => {
	const btn = page.getByRole("button", { name: "Not now" });
	if (await btn.isVisible().catch(() => false)) await btn.click();
};

let mailId = null;
for (const width of widths) {
	const height = width === 1440 ? 900 : 932;
	const context = await browser.newContext({
		viewport: { width, height },
		deviceScaleFactor: width === 1440 ? 1 : 2,
		permissions: ["camera", "microphone"],
	});
	await context.addCookies([
		{ name: "next-auth.session-token", value: token, domain: "localhost", path: "/", httpOnly: true, secure: true, sameSite: "None" },
	]);
	const page = await context.newPage();

	await page.goto(`${BASE}/dashboard/caps`, { waitUntil: "networkidle" });
	await page.waitForTimeout(1500);
	await dismissPasskey(page);
	await page.getByRole("button", { name: /Record in browser/i }).first().click();
	await page.waitForTimeout(2500);
	const cam = page.getByRole("combobox").filter({ hasText: /No Camera/i }).first();
	if (await cam.isVisible().catch(() => false)) {
		await cam.click();
		await page.getByRole("option").nth(1).click();
	}
	await page.waitForTimeout(3000);
	await page.screenshot({ path: `${outDir}/recorder-${width}.png` });
	await page.keyboard.press("Escape");

	await page.goto(`${BASE}/s/${videoId}`, { waitUntil: "networkidle" });
	await page.waitForTimeout(4000);
	await dismissPasskey(page);
	await page.screenshot({ path: `${outDir}/watch-${width}.png` });

	await page.getByRole("button", { name: /Sharing:/ }).first().click();
	await page.waitForTimeout(2500);
	if (width === 1440) {
		await page.getByPlaceholder("viewer@example.com").fill("ad@video.localhost");
		await page.getByRole("button", { name: "Invite", exact: true }).click();
		await page.waitForTimeout(4000);
	}
	await page.screenshot({ path: `${outDir}/share-sheet-${width}.png` });

	for (let i = 0; i < 10 && !mailId; i++) {
		const list = await (await fetch("http://localhost:8125/api/v1/messages?limit=5")).json();
		mailId = list.messages.find((m) => m.Subject.includes("sent you"))?.ID;
		if (!mailId) await new Promise((r) => setTimeout(r, 1000));
	}
	if (mailId) {
		await page.goto(`http://localhost:8125/view/${mailId}.html`, { waitUntil: "networkidle" });
		await page.waitForTimeout(1500);
		await page.screenshot({ path: `${outDir}/email-${width}.png`, fullPage: true });
	}
	await context.close();
}
await browser.close();
console.log("mail", mailId, fs.readdirSync(outDir));
