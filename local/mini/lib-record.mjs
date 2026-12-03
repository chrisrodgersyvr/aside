export async function recordOnce(p, BASE, seconds = 10) {
	await p.goto(`${BASE}/dashboard/caps/record`, { waitUntil: "networkidle" });
	await p.locator("select").first().waitFor({ timeout: 15000 });
	await p.waitForTimeout(1500);
	await p.locator("select").first().selectOption({ index: 1 });
	await p.waitForTimeout(1500);
	await p.getByRole("button", { name: "Record", exact: true }).click();
	await p.waitForTimeout(seconds * 1000 + 1000);
	await p.getByRole("button", { name: "Stop", exact: true }).click();
}
