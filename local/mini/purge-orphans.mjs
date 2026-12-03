// Lists (and with --delete, removes) storage objects under <ownerId>/ whose video id is not in the videos table.
import fs from "node:fs";
import { createRequire } from "node:module";
import { sql } from "./sql.mjs";
const require = createRequire(new URL("../../node_modules/x.js", import.meta.url));
const { S3Client, ListObjectsV2Command, DeleteObjectsCommand } = require("@aws-sdk/client-s3");
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")]; }));
const owner = process.argv[2];
if (!/^[a-z0-9]{15}$/.test(owner ?? "")) throw new Error("owner id required");
const s3 = new S3Client({ region: env.CAP_AWS_REGION, endpoint: env.S3_INTERNAL_ENDPOINT, forcePathStyle: true, credentials: { accessKeyId: env.CAP_AWS_ACCESS_KEY, secretAccessKey: env.CAP_AWS_SECRET_KEY } });
const live = new Set(sql("select id from videos").split("\n").filter(Boolean));
const keys = []; let token;
do { const r = await s3.send(new ListObjectsV2Command({ Bucket: env.CAP_AWS_BUCKET, Prefix: owner + "/", ContinuationToken: token })); for (const o of r.Contents ?? []) keys.push(o.Key); token = r.NextContinuationToken; } while (token);
const orphans = keys.filter((k) => !live.has(k.split("/")[1]));
console.log("objects", keys.length, "orphans", orphans.length, "videos", new Set(orphans.map((k) => k.split("/")[1])).size);
if (process.argv.includes("--delete")) for (let i = 0; i < orphans.length; i += 1000) { const r = await s3.send(new DeleteObjectsCommand({ Bucket: env.CAP_AWS_BUCKET, Delete: { Objects: orphans.slice(i, i + 1000).map((Key) => ({ Key })) } })); console.log("deleted", r.Deleted?.length ?? 0, "errors", r.Errors?.length ?? 0); }
