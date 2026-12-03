import { readFileSync } from "node:fs";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { sql } from "./sql.mjs";

const env = Object.fromEntries(
	readFileSync(new URL("../../.env", import.meta.url), "utf8")
		.split("\n")
		.filter((l) => l.includes("=") && !l.startsWith("#"))
		.map((l) => {
			const i = l.indexOf("=");
			return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")];
		}),
);

const client = new S3Client({
	region: env.CAP_AWS_REGION,
	endpoint: env.S3_INTERNAL_ENDPOINT,
	forcePathStyle: true,
	credentials: {
		accessKeyId: env.CAP_AWS_ACCESS_KEY,
		secretAccessKey: env.CAP_AWS_SECRET_KEY,
	},
});

const email = "owner@example.com";
const userId = sql(`select id from users where email='${email}'`);
if (!userId) throw new Error(`no user ${email}`);
const current = sql(`select coalesce(image,'') from users where id='${userId}'`);
if (current.startsWith(`users/${userId}/seed-`)) {
	console.log("already set", current);
	process.exit(0);
}
const key = `users/${userId}/seed-${Date.now()}.jpg`;
await client.send(
	new PutObjectCommand({
		Bucket: env.CAP_AWS_BUCKET,
		Key: key,
		Body: readFileSync(new URL("../../apps/web/public/aside/face.svg", import.meta.url)),
		ContentType: "image/jpeg",
	}),
);
sql(`update users set image='${key}' where id='${userId}'`);
console.log("set", key);
