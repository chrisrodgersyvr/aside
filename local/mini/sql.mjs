import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";

const env = Object.fromEntries(
	fs.readFileSync(new URL("../../.env", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")]; }),
);
export const sql = (q) =>
	execFileSync(`${os.homedir()}/.local/opt/mysql/bin/mysql`, ["-S", `${os.homedir()}/aside-data/mysql.sock`, "-uroot", `-p${env.MYSQL_ROOT_PASSWORD}`, "aside", "-N", "-B", "-e", q], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

