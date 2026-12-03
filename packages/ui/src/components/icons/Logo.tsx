// Product wordmark. The name comes from NEXT_PUBLIC_PRODUCT_NAME so the brand
// can be swapped without code changes.
const PRODUCT_NAME = (
	process.env.NEXT_PUBLIC_PRODUCT_NAME || "Aside"
).toLowerCase();

const GREEN = "#0D2A1B";
const INK_ON_GREEN = "#EEF5E4";

export const Logo = ({
	className,
	white,
	hideLogoName,
	style,
}: {
	className?: string;
	showVersion?: boolean;
	showBeta?: boolean;
	white?: boolean;
	hideLogoName?: boolean;
	style?: React.CSSProperties;
	viewBoxDimensions?: `${string} ${string} ${string} ${string}`;
}) => {
	const fill = white ? INK_ON_GREEN : GREEN;

	if (hideLogoName) {
		return (
			<div className="flex items-center">
				<svg
					viewBox="0 0 40 40"
					xmlns="http://www.w3.org/2000/svg"
					className={className}
					style={style}
					role="img"
					aria-label={PRODUCT_NAME}
				>
					<rect width="40" height="40" rx="10" fill={GREEN} />
					<text
						x="20"
						y="29"
						textAnchor="middle"
						fill="#C6F26E"
						style={{
							fontFamily: "var(--font-display), sans-serif",
							fontWeight: 800,
							fontSize: 30,
							letterSpacing: "-0.05em",
						}}
					>
						{PRODUCT_NAME.charAt(0)}
					</text>
				</svg>
			</div>
		);
	}

	const width = Math.max(40, Math.round(PRODUCT_NAME.length * 19.5));

	return (
		<div className="flex items-center">
			<svg
				viewBox={`0 0 ${width} 40`}
				xmlns="http://www.w3.org/2000/svg"
				preserveAspectRatio="xMinYMid meet"
				className={className}
				style={style}
				role="img"
				aria-label={PRODUCT_NAME}
			>
				<text
					x="0"
					y="31"
					fill={fill}
					style={{
						fontFamily: "var(--font-display), sans-serif",
						fontWeight: 800,
						fontVariationSettings: "'opsz' 96",
						fontSize: 40,
						letterSpacing: "-0.055em",
					}}
				>
					{PRODUCT_NAME}
				</text>
			</svg>
		</div>
	);
};
