"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCT_NAME } from "@/lib/brand";

const CHECK_EVERY_MS = 5 * 60 * 1000;

// Errors a tab from an older build hits after a deploy: its server actions
// and code chunks no longer exist on the new server.
const STALE_BUILD_ERROR =
	/Failed to find Server Action|Server Reference ID|older or newer deployment|ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module/i;

async function fetchBuild(): Promise<string | null> {
	try {
		const response = await fetch("/api/aside-version", { cache: "no-store" });
		if (!response.ok) return null;
		const body = (await response.json()) as { build?: unknown };
		return typeof body.build === "string" ? body.build : null;
	} catch {
		return null;
	}
}

// A tab left open across a deploy shows a bar asking for a refresh, instead
// of failing on the next click. It never reloads by itself, so a recording or
// an upload in progress is never cut off.
export function AsideUpdateBar() {
	const [stale, setStale] = useState(false);
	const loadedBuild = useRef<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		const check = async () => {
			const build = await fetchBuild();
			if (cancelled || !build) return;
			if (loadedBuild.current === null) loadedBuild.current = build;
			else if (build !== loadedBuild.current) setStale(true);
		};
		void check();

		const onVisible = () => {
			if (document.visibilityState === "visible") void check();
		};
		const onError = (event: ErrorEvent) => {
			if (STALE_BUILD_ERROR.test(String(event.message ?? ""))) setStale(true);
		};
		const onRejection = (event: PromiseRejectionEvent) => {
			const reason = event.reason as { message?: unknown } | undefined;
			const text = String(reason?.message ?? reason ?? "");
			if (STALE_BUILD_ERROR.test(text)) setStale(true);
		};
		const timer = setInterval(check, CHECK_EVERY_MS);
		document.addEventListener("visibilitychange", onVisible);
		window.addEventListener("focus", onVisible);
		window.addEventListener("error", onError);
		window.addEventListener("unhandledrejection", onRejection);
		return () => {
			cancelled = true;
			clearInterval(timer);
			document.removeEventListener("visibilitychange", onVisible);
			window.removeEventListener("focus", onVisible);
			window.removeEventListener("error", onError);
			window.removeEventListener("unhandledrejection", onRejection);
		};
	}, []);

	if (!stale) return null;
	return (
		// biome-ignore lint/a11y/useSemanticElements: a live region bar, not a form result
		<div
			role="status"
			className="flex fixed bottom-4 left-1/2 z-[1000] gap-4 items-center py-2 pr-2 pl-5 rounded-full -translate-x-1/2 shadow-[0_12px_32px_-12px_rgba(13,42,27,0.5)] bg-[var(--aside-green)] text-[var(--aside-ink)] max-w-[calc(100vw-2rem)]"
		>
			<span className="text-sm font-semibold leading-5">
				{PRODUCT_NAME} just updated.
			</span>
			<button
				type="button"
				onClick={() => window.location.reload()}
				className="aside-pill px-4 h-9 text-sm font-bold rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-lime)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-green)]"
			>
				Refresh
			</button>
		</div>
	);
}
