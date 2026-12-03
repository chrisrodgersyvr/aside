import type { ReactNode } from "react";
import { OG_DISPLAY, OG_TEXT } from "@/lib/og/fonts";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_GREEN = "#0D2A1B";
export const OG_LIME = "#C6F26E";
export const OG_INK = "#EEF5E4";
export const OG_SOFT = "rgba(238,245,228,0.66)";

export const OgCanvas = ({
	grain,
	children,
}: {
	grain: string;
	children: ReactNode;
}) => (
	<div
		style={{
			display: "flex",
			position: "relative",
			width: OG_WIDTH,
			height: OG_HEIGHT,
			background: OG_GREEN,
			color: OG_INK,
			fontFamily: OG_TEXT,
			overflow: "hidden",
		}}
	>
		<div
			style={{
				display: "flex",
				position: "absolute",
				top: 0,
				left: 0,
				width: "100%",
				height: "100%",
				backgroundImage: `url(${grain})`,
				backgroundSize: "256px 256px",
				opacity: 0.05,
			}}
		/>
		{children}
	</div>
);

export const Wordmark = ({ size = 52 }: { size?: number }) => (
	<div
		style={{
			display: "flex",
			fontFamily: OG_DISPLAY,
			fontWeight: 800,
			fontSize: size,
			letterSpacing: -size * 0.05,
			lineHeight: 1,
			color: OG_INK,
		}}
	>
		aside
	</div>
);

export const Headline = ({
	size,
	lines,
	children,
}: {
	size: number;
	lines: number;
	children: ReactNode;
}) => (
	<div
		style={{
			display: "block",
			fontFamily: OG_DISPLAY,
			fontWeight: 800,
			fontSize: size,
			lineHeight: 1.04,
			letterSpacing: -size * 0.03,
			color: OG_INK,
			lineClamp: lines,
		}}
	>
		{children}
	</div>
);

export const Body = ({
	size,
	children,
}: {
	size: number;
	children: ReactNode;
}) => (
	<div
		style={{
			display: "block",
			fontSize: size,
			lineHeight: 1.4,
			color: OG_SOFT,
			lineClamp: 3,
		}}
	>
		{children}
	</div>
);
