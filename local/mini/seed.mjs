import fs from "node:fs";
import { sql } from "./sql.mjs";

const chris = sql("select id from users where email='owner@example.com'");
const ad = sql("select id from users where email='teammate@example.com'");
const good = sql(`select id from videos where ownerId='${chris}' and transcriptionStatus='COMPLETE' order by createdAt asc limit 3`).split("\n");
const keep = new Set(good);
for (const id of sql("select id from videos").split("\n").filter(Boolean)) if (!keep.has(id)) sql(`delete from videos where id='${id}'`);
sql("delete from video_viewer_grants; delete from notifications");
const [a, b, c] = good;
const rename = (id, name, hoursAgo, extra = "") => sql(`update videos set name='${name}', createdAt=now() - interval ${hoursAgo} hour, updatedAt=now() - interval ${hoursAgo} hour, public=0, settings=null ${extra} where id='${id}'`);
rename(a, "Landing page walkthrough", 18);
rename(b, "Pricing section, notes for the call", 30);
rename(c, "Onboarding flow, first pass", 80);
sql(`insert into video_viewer_grants (id,videoId,email,invitedByUserId) values ('g1${a.slice(0, 10)}','${a}','teammate@example.com','${chris}')`);
sql(`update videos set public=1, settings='{"linkAccess":"anyone","linkExpiresAt":"${new Date(Date.now() + 6 * 864e5).toISOString()}"}' where id='${b}'`);

const dup = (suffix, name, set) => {
	const id = `st${suffix}${a.slice(0, 12)}`;
	sql(`delete from videos where id='${id}'`);
	sql(`insert into videos (id, ownerId, orgId, name, bucket, source, createdAt, updatedAt, duration, width, height, public, transcriptionStatus) select '${id}', ownerId, orgId, '${name}', bucket, source, now() - interval 5 hour, now() - interval 5 hour, duration, width, height, 0, transcriptionStatus from videos where id='${a}'`);
	if (set) sql(`update videos set ${set} where id='${id}'`);
	return id;
};
const ids = {
	good: a,
	link: b,
	priv: c,
	failed: dup("f", "Transcript failed example", "transcriptionStatus='ERROR'"),
	nospeech: dup("n", "No speech example", "transcriptionStatus='NO_AUDIO'"),
	transcribing: dup("t", "Transcribing example", "transcriptionStatus='PROCESSING'"),
	expired: dup("x", "Expired link example", `public=1, settings='{"linkAccess":"anyone","linkExpiresAt":"${new Date(Date.now() - 864e5).toISOString()}"}'`),
};
fs.writeFileSync("/tmp/aside-ids.json", JSON.stringify(ids));
console.log(ids);
