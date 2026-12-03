import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ffmpegStaticPath from "ffmpeg-static";
import workflowNext from "workflow/next";

const { withWorkflow } = workflowNext;

const envFile = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "../../.env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const packageJson = JSON.parse(
	fs.readFileSync(path.resolve("./package.json"), "utf8"),
);
const { version } = packageJson;

const appDirectory = fileURLToPath(new URL(".", import.meta.url));
const ffmpegTracingIncludes = ffmpegStaticPath
	? [
			path
				.relative(appDirectory, fs.realpathSync(ffmpegStaticPath))
				.split(path.sep)
				.join("/"),
		]
	: [];

const nextConfig = {
	outputFileTracingRoot: path.resolve(appDirectory, "../.."),
	reactStrictMode: true,
	serverExternalPackages: ["ffmpeg-static", "prettier"],
	outputFileTracingIncludes: {
		"/.well-known/workflow/v1/step": ffmpegTracingIncludes,
		"/api/og": ["./lib/og/fonts/*.ttf", "./lib/og/assets/*.jpg"],
		"/api/video/og": [
			"./lib/og/fonts/*.ttf",
			"./lib/og/assets/*.jpg",
			...ffmpegTracingIncludes,
		],
	},
	transpilePackages: [
		"@cap/ui",
		"@cap/utils",
		"@cap/web-api-contract",
		"@cap/web-domain",
		"@cap/env",
		"@cap/database",
		"@cap/recorder-core",
	],
	typescript: {
		ignoreBuildErrors: true,
	},
	experimental: {
		cpus: 2,
		optimizePackageImports: [
			"@cap/ui",
			"@cap/utils",
			"lucide-react",
			"motion",
			"@tanstack/react-query",
			"@radix-ui/react-dialog",
			"@radix-ui/react-dropdown-menu",
			"@radix-ui/react-popover",
			"@radix-ui/react-select",
			"@radix-ui/react-tooltip",
			"date-fns",
		],
	},
	async headers() {
		return [
			{
				source: "/(.*)",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-DNS-Prefetch-Control", value: "off" },
				],
			},
			{
				source: "/((?!api/auth/).*)",
				headers: [
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
				],
			},
		];
	},
	env: {
		appVersion: version,
	},
	output:
		process.env.NEXT_PUBLIC_DOCKER_BUILD === "true" ? "standalone" : undefined,
};

export default withWorkflow(nextConfig);
