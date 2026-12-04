"use client";

import { type ReactNode, useEffect, useState } from "react";

// Stock portraits that rotate in the round face bubbles (sign-in panel and the
// Library hero). Files live in public/aside/portraits with their sources in
// CREDITS.md there. With an empty list each bubble shows its fallback.
export const PORTRAITS: string[] = [1, 2, 3, 4, 5].map(
	(n) => `/aside/portraits/portrait-${n}.webp`,
);
const HOLD_MS = 4000;

export function RotatingPortraits({ fallback }: { fallback: ReactNode }) {
	if (PORTRAITS.length === 0) return <>{fallback}</>;
	return <Rotation portraits={PORTRAITS} />;
}

function Rotation({ portraits }: { portraits: string[] }) {
	const [index, setIndex] = useState(0);

	useEffect(() => {
		if (portraits.length < 2) return;
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		if (reduced.matches) return;
		const timer = setInterval(
			() => setIndex((current) => (current + 1) % portraits.length),
			HOLD_MS,
		);
		return () => clearInterval(timer);
	}, [portraits.length]);

	return (
		<>
			{portraits.map((src, i) => (
				// biome-ignore lint/performance/noImgElement: static brand images
				<img
					key={src}
					src={src}
					alt=""
					width={400}
					height={400}
					loading={i === 0 ? "eager" : "lazy"}
					className="aside-portrait"
					data-active={i === index ? "true" : undefined}
				/>
			))}
		</>
	);
}
