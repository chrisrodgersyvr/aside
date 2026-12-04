import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

// The build this server runs. Open tabs compare it with the one they loaded
// to notice a deploy (see AsideUpdateBar). Read once per process: a deploy
// restarts the process.
let buildId: string | null = null;

function readBuildId() {
	if (buildId === null) {
		try {
			buildId = fs
				.readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8")
				.trim();
		} catch {
			buildId = "dev";
		}
	}
	return buildId;
}

export function GET() {
	return Response.json(
		{ build: readBuildId() },
		{ headers: { "cache-control": "no-store" } },
	);
}
