import fs from "node:fs";
import { BASE, MAIL, launch, newContext, session, latestMail } from "./pw-lib.mjs";
import { recordOnce } from "./lib-record.mjs";

const [, , outDir, group] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const ids = JSON.parse(fs.readFileSync("/tmp/aside-ids.json", "utf8"));
const CHRIS = "owner@example.com";
const AD = "teammate@example.com";
const widths = [1440, 430];
const log = (...a) => console.log(...a);

async function run(name, fn) {
	try {
		await fn();
		log("ok", name);
	} catch (e) {
		log("FAILED", name, String(e.message).split("\n")[0]);
	}
}

async function withUser(email, fn, { width = 1440, init } = {}) {
	const b = await launch();
	const c = await newContext(b, width);
	if (init) await c.addInitScript(init);
	if (email) await session(c, email);
	const p = await c.newPage();
	try {
		await fn(p, c);
	} finally {
		await b.close();
	}
}

const snap = (p, name, w, full = false) => p.screenshot({ path: `${outDir}/${name}-${w}.png`, fullPage: full });
const go = async (p, path, wait = 1800) => {
	await p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
	await p.waitForTimeout(wait);
};

if (group === "anon") {
	for (const w of widths) {
		await withUser(null, async (p) => {
			await run(`login-${w}`, async () => { await go(p, "/login"); await snap(p, "01-login", w); });
			await run(`login-notinvited-${w}`, async () => {
				await go(p, "/login");
				await p.getByRole("textbox").first().fill("stranger@example.com");
				await p.keyboard.press("Enter");
				await p.waitForTimeout(3500);
				await snap(p, "02-login-not-invited", w);
			});
			await run(`code-${w}`, async () => {
				await go(p, "/login");
				await p.getByRole("textbox").first().fill(CHRIS);
				await p.keyboard.press("Enter");
				await p.waitForTimeout(4000);
				await snap(p, "03-code-entry", w);
				await p.keyboard.type("000000");
				await p.waitForTimeout(3000);
				await snap(p, "04-code-wrong", w);
			});
			await run(`notfound-${w}`, async () => { await go(p, "/nothing-here"); await snap(p, "05-not-found", w); });
			await run(`mail-${w}`, async () => {
				const m = await latestMail(CHRIS, { subject: "code" });
				await p.goto(`${MAIL}/view/${m.ID}.html`, { waitUntil: "networkidle" });
				await snap(p, "06-email-code", w, true);
			});
		}, { width: w });
	}
} else if (group === "chris") {
	for (const w of widths) {
		await withUser(CHRIS, async (p) => {
			await run(`library-${w}`, async () => { await go(p, "/dashboard/caps"); await snap(p, "10-library", w); await snap(p, "10-library-full", w, true); });
			await run(`account-menu-${w}`, async () => { await p.getByRole("button", { name: /Chris/ }).first().click(); await p.waitForTimeout(600); await snap(p, "11-account-menu", w); await p.keyboard.press("Escape"); });
			await run(`archived-${w}`, async () => { await go(p, "/dashboard/caps/archived"); await snap(p, "12-archived", w); });
			await run(`settings-${w}`, async () => { await go(p, "/dashboard/settings/account"); await snap(p, "13-settings", w); await snap(p, "13-settings-full", w, true); });
			await run(`record-landing-${w}`, async () => { await go(p, "/dashboard/caps/record"); await snap(p, "14-record-landing", w); });
			await run(`video-owner-${w}`, async () => { await go(p, `/s/${ids.good}`, 4000); await snap(p, "20-video-owner", w); await snap(p, "20-video-owner-full", w, true); });
			await run(`video-menu-${w}`, async () => { await p.getByRole("button", { name: /more|menu|options/i }).first().click(); await p.waitForTimeout(500); await snap(p, "21-video-menu", w); await p.keyboard.press("Escape"); });
			for (const [key, id] of [["specific", ids.good], ["link", ids.link], ["private", ids.priv]]) {
				await run(`share-${key}-${w}`, async () => {
					await go(p, `/s/${id}`, 3000);
					await p.getByRole("button", { name: /^Share/ }).first().click();
					await p.waitForTimeout(1200);
					await snap(p, `22-share-${key}`, w);
					await p.keyboard.press("Escape");
				});
			}
			for (const [key, id] of [["transcribing", ids.transcribing], ["failed", ids.failed], ["nospeech", ids.nospeech], ["expired-owner", ids.expired]]) {
				await run(`state-${key}-${w}`, async () => { await go(p, `/s/${id}`, 2500); await snap(p, `30-owner-${key}`, w); });
			}
			await run(`folder-new-${w}`, async () => { await go(p, "/dashboard/caps"); await p.getByRole("button", { name: /New folder/ }).first().click(); await p.waitForTimeout(700); await snap(p, "15-new-folder", w); });
			await run(`search-${w}`, async () => { await go(p, "/dashboard/caps?q=zzzz"); await snap(p, "16-search-empty", w); });
		}, { width: w });
	}
} else if (group === "ad") {
	for (const w of widths) {
		await withUser(AD, async (p) => {
			await run(`library-empty-${w}`, async () => { await go(p, "/dashboard/caps"); await snap(p, "40-library-empty", w); });
			await run(`archived-empty-${w}`, async () => { await go(p, "/dashboard/caps/archived"); await snap(p, "41-archived-empty", w); });
			await run(`settings-${w}`, async () => { await go(p, "/dashboard/settings/account"); await snap(p, "42-settings-ad", w); });
			await run(`viewer-specific-${w}`, async () => { await go(p, `/s/${ids.good}`, 4500); await snap(p, "50-viewer-granted", w); await snap(p, "50-viewer-granted-full", w, true); });
			await run(`viewer-noaccess-${w}`, async () => { await go(p, `/s/${ids.priv}`); await snap(p, "51-viewer-no-access", w); });
			await run(`viewer-expired-${w}`, async () => { await go(p, `/s/${ids.expired}`); await snap(p, "52-viewer-expired", w); });
			await run(`viewer-notfound-${w}`, async () => { await go(p, "/s/doesnotexist123"); await snap(p, "53-viewer-not-found", w); });
		}, { width: w });
	}
} else if (group === "guest") {
	for (const w of widths) {
		await withUser(null, async (p) => {
			await run(`guest-link-${w}`, async () => { await go(p, `/s/${ids.link}`, 4500); await snap(p, "60-guest-link", w); await snap(p, "60-guest-link-full", w, true); });
			await run(`guest-specific-${w}`, async () => { await go(p, `/s/${ids.good}`); await snap(p, "61-guest-sign-in", w); });
			await run(`guest-private-${w}`, async () => { await go(p, `/s/${ids.priv}`); await snap(p, "62-guest-private", w); });
			await run(`guest-expired-${w}`, async () => { await go(p, `/s/${ids.expired}`); await snap(p, "63-guest-expired", w); });
		}, { width: w });
	}
} else if (group === "record") {
	await withUser(CHRIS, async (p) => {
		await go(p, "/dashboard/caps/record", 3000);
		await snap(p, "70-record-ready", 1440);
		await run("camera", async () => {
			await p.locator("select").first().selectOption({ index: 1 });
			await p.waitForTimeout(2000);
			await snap(p, "73-camera-on", 1440);
		});
		await p.getByRole("button", { name: "Record", exact: true }).click();
		await p.waitForTimeout(900); await snap(p, "74-countdown", 1440);
		await p.waitForTimeout(5000); await snap(p, "75-recording", 1440);
		await run("pause", async () => {
			await p.getByRole("button", { name: /Pause/ }).first().click();
			await p.waitForTimeout(800); await snap(p, "76-paused", 1440);
			await p.getByRole("button", { name: /Resume|Continue/ }).first().click();
			await p.waitForTimeout(2500);
		});
		await p.getByRole("button", { name: "Stop", exact: true }).click();
		await p.waitForTimeout(500); await snap(p, "77-uploading-a", 1440);
		await p.waitForTimeout(1200); await snap(p, "77-uploading-b", 1440);
		for (let i = 0; i < 40 && !p.url().includes("/s/"); i++) await p.waitForTimeout(1500);
		await p.waitForTimeout(3000);
		await snap(p, "78-after-recording-video-page", 1440);
	});
	await withUser(CHRIS, async (p) => {
		await go(p, "/dashboard/caps/record", 3000);
		await snap(p, "80-record-phone", 430);
		await run("phone-camera", async () => {
			await p.locator("select").first().selectOption({ index: 1 });
			await p.waitForTimeout(2000);
			await snap(p, "81-phone-recorder-camera", 430);
		});
	}, { width: 430, init: "delete MediaDevices.prototype.getDisplayMedia" });
	await withUser(CHRIS, async (p) => {
		await go(p, "/dashboard/caps");
		await p.getByRole("link", { name: /^Record/ }).first().click();
		await p.waitForTimeout(3000);
		await snap(p, "72-library-record-to-page", 1440);
	});
}
log("done", group);
