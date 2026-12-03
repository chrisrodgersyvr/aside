import fs from "node:fs";
import { BASE, launch, newContext, signIn } from "./pw-lib.mjs";
import { recordOnce } from "./lib-record.mjs";
import { sql } from "./sql.mjs";

const out = [];
let failed = 0;
const step = async (name, fn) => {
	try {
		const detail = await fn();
		out.push(`PASS  ${name}${detail ? `  (${detail})` : ""}`);
	} catch (e) {
		failed++;
		out.push(`FAIL  ${name}  (${String(e.message).split("\n")[0]})`);
		throw e;
	}
};
const CHRIS = "owner@example.com";
let videoId = "";
let link = "";
const b = await launch();
try {
	const c = await newContext(b);
	const p = await c.newPage();
	await step("sign in as Chris with the code from the mail catcher", async () => {
		const r = await signIn(c, CHRIS);
		if (r.status !== 302 || !String(r.location).includes("/dashboard")) throw new Error(JSON.stringify(r));
		await p.goto(`${BASE}/dashboard/caps`, { waitUntil: "networkidle" });
		if (!p.url().includes("/dashboard/caps")) throw new Error(p.url());
		return `code ${r.code}`;
	});
	await step("record 10 seconds with fake screen, camera and speaking mic", async () => {
		await recordOnce(p, BASE, 10);
		for (let i = 0; i < 60 && !p.url().includes("/s/"); i++) await p.waitForTimeout(1500);
		videoId = p.url().split("/s/")[1]?.split(/[?#]/)[0] ?? "";
		if (!videoId) throw new Error("never reached the video page");
		return videoId;
	});
	await step("transcript and first-sentence title arrive", async () => {
		let status = "";
		let name = "";
		for (let i = 0; i < 80; i++) {
			[status, name] = sql(`select transcriptionStatus, name from videos where id='${videoId}'`).split("\t");
			if (status === "COMPLETE") break;
			await new Promise((r) => setTimeout(r, 3000));
		}
		if (status !== "COMPLETE") throw new Error(`transcription ${status}`);
		if (/^(Cap )?Recording - /.test(name)) throw new Error(`title still default: ${name}`);
		await p.reload({ waitUntil: "networkidle" });
		await p.waitForTimeout(2000);
		const lines = await p.getByText(/test|title|aside/i).count();
		if (lines < 1) throw new Error("no transcript text on page");
		return `title "${name}"`;
	});
	await step("share by link with 7 day expiry", async () => {
		await p.getByRole("button", { name: /^Share/ }).first().click();
		await p.getByText("Anyone with the link").first().click();
		await p.waitForTimeout(1500);
		await p.getByText("7 days", { exact: true }).click();
		await p.waitForTimeout(1500);
		const stored = sql(`select public, settings from videos where id='${videoId}'`);
		if (!stored.startsWith("1") || !stored.includes("linkExpiresAt")) throw new Error(stored);
		link = `${BASE}/s/${videoId}`;
		await p.keyboard.press("Escape");
		return stored.replace(/\s+/g, " ").slice(0, 90);
	});
	await step("a fresh browser opens the link without signing in", async () => {
		const b2 = await launch();
		try {
			const g = await (await newContext(b2)).newPage();
			await g.goto(link, { waitUntil: "networkidle" });
			await g.waitForTimeout(3000);
			const res = await g.request.get(`${BASE}/api/playlist?videoId=${videoId}&videoType=mp4`);
			const body = await g.locator("body").innerText();
			if (/private|sign in|Ask/i.test(body.slice(0, 400)) && !/Transcript/i.test(body)) throw new Error(`blocked: ${body.slice(0, 120)}`);
			if (!/Transcript/i.test(body)) throw new Error("no viewer page");
			return `playlist ${res.status()}`;
		} finally {
			await b2.close();
		}
	});
	await step("revoke, then the old link fails", async () => {
		await p.goto(link, { waitUntil: "networkidle" });
		await p.getByRole("button", { name: /^Share$/ }).first().click();
		await p.getByRole("button", { name: "Stop sharing" }).first().click();
		await p.waitForTimeout(800);
		const confirm = p.getByRole("button", { name: "Stop sharing" }).last();
		await confirm.click();
		await p.waitForTimeout(2500);
		const stored = sql(`select public from videos where id='${videoId}'`);
		if (stored !== "0") throw new Error(`public=${stored}`);
		const b2 = await launch();
		try {
			const g = await (await newContext(b2)).newPage();
			await g.goto(link, { waitUntil: "networkidle" });
			await g.waitForTimeout(2000);
			const body = await g.locator("body").innerText();
			if (/Transcript/i.test(body)) throw new Error("old link still plays");
			const res = await g.request.get(`${BASE}/api/playlist?videoId=${videoId}&videoType=mp4`);
			if (res.status() < 400) throw new Error(`playlist still ${res.status()}`);
			return `viewer sees "${body.replace(/\s+/g, " ").slice(0, 50)}", playlist ${res.status()}`;
		} finally {
			await b2.close();
		}
	});
	await step("delete the video", async () => {
		await p.goto(link, { waitUntil: "networkidle" });
		await p.getByRole("button", { name: "More actions" }).click();
		await p.getByText("Delete video").first().click();
		await p.waitForTimeout(600);
		await p.getByRole("button", { name: /^Delete video$/ }).last().click();
		for (let i = 0; i < 20 && sql(`select count(*) from videos where id='${videoId}'`) !== "0"; i++) await p.waitForTimeout(1000);
		if (sql(`select count(*) from videos where id='${videoId}'`) !== "0") throw new Error("row still there");
		return `now at ${new URL(p.url()).pathname}`;
	});
} catch {
} finally {
	await b.close();
	const text = `${out.join("\n")}\n${failed ? "RESULT: FAILED" : "RESULT: ALL PASSED"}\n`;
	console.log(text);
	fs.writeFileSync(process.argv[2] ?? "/tmp/e2e-result.txt", text);
}
