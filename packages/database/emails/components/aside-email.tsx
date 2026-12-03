import { Body, Head, Html, Img, Preview, Text } from "@react-email/components";
import type { CSSProperties, ReactNode } from "react";

export const GREEN = "#0D2A1B";
export const LIME = "#C6F26E";
export const INK = "#EEF5E4";
export const MUTED = "#5D6B60";
export const PAGE = "#F3F5EE";
export const FIELD = "#EDF0E8";
export const DISPLAY =
	"'Bricolage Grotesque', 'Hanken Grotesk', 'Avenir Next', 'Trebuchet MS', Helvetica, Arial, sans-serif";
export const UI =
	"'Hanken Grotesk', 'Avenir Next', 'Segoe UI', Helvetica, Arial, sans-serif";

const SOURCE_URL =
	process.env.NEXT_PUBLIC_SOURCE_URL || "https://github.com/CapSoftware/Cap";

export const bodyText: CSSProperties = {
	margin: "0 0 16px",
	fontFamily: UI,
	fontSize: 16,
	lineHeight: "24px",
	color: GREEN,
};

export const mutedText: CSSProperties = {
	margin: 0,
	fontFamily: UI,
	fontSize: 14,
	lineHeight: "20px",
	color: MUTED,
};

export function EmailFooter({ productName }: { productName: string }) {
	return (
		<table
			role="presentation"
			width="100%"
			cellPadding={0}
			cellSpacing={0}
			border={0}
			style={{ maxWidth: 560, margin: "0 auto" }}
		>
			<tbody>
				<tr>
					<td style={{ padding: "16px 4px 0" }}>
						<Text style={{ ...mutedText, fontSize: 13, lineHeight: "20px" }}>
							{productName}. Free software under the AGPL. Source code:{" "}
							<a
								href={SOURCE_URL}
								style={{ color: MUTED, textDecoration: "underline" }}
							>
								{SOURCE_URL.replace(/^https?:\/\//, "")}
							</a>
						</Text>
					</td>
				</tr>
			</tbody>
		</table>
	);
}

export function Wordmark({ productName }: { productName: string }) {
	return (
		<span
			style={{
				fontFamily: DISPLAY,
				fontWeight: 800,
				fontSize: 28,
				lineHeight: "28px",
				letterSpacing: "-0.04em",
				color: INK,
			}}
		>
			{productName.toLowerCase()}
		</span>
	);
}

export function FaceCircle({
	name,
	faceSrc,
}: {
	name: string;
	faceSrc?: string | null;
}) {
	return (
		<div style={{ margin: "-64px 0 24px", textAlign: "right", lineHeight: 0 }}>
			<table
				role="presentation"
				cellPadding={0}
				cellSpacing={0}
				border={0}
				align="right"
			>
				<tbody>
					<tr>
						<td
							align="center"
							valign="middle"
							width={64}
							height={64}
							bgcolor={GREEN}
							style={{
								width: 64,
								height: 64,
								borderRadius: 999,
								background: GREEN,
								border: `4px solid ${LIME}`,
								fontFamily: DISPLAY,
								fontWeight: 800,
								fontSize: 28,
								lineHeight: "56px",
								color: LIME,
								boxSizing: "border-box",
							}}
						>
							{faceSrc ? (
								<Img
									src={faceSrc}
									width={56}
									height={56}
									alt=""
									style={{ display: "block", borderRadius: 999 }}
								/>
							) : (
								name.slice(0, 1).toUpperCase()
							)}
						</td>
					</tr>
				</tbody>
			</table>
			<div style={{ clear: "both" }} />
		</div>
	);
}

export function EmailPage({
	preview,
	productName,
	face = "initial",
	faceSrc,
	faceName,
	children,
}: {
	preview: string;
	productName: string;
	face?: "initial" | "none";
	faceSrc?: string | null;
	faceName?: string;
	children: ReactNode;
}) {
	return (
		<Html lang="en">
			<Head>
				<meta name="color-scheme" content="light only" />
				<meta name="supported-color-schemes" content="light only" />
				<link
					rel="stylesheet"
					href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Hanken+Grotesk:wght@400;600;700&display=swap"
				/>
			</Head>
			<style>{`@media only screen and (max-width: 480px) { .aside-outer { padding: 24px 12px !important; } .aside-body { padding: 28px 20px 36px !important; } .aside-head { padding: 20px 20px !important; } .aside-code { font-size: 44px !important; line-height: 48px !important; } }`}</style>
			<Preview>{preview}</Preview>
			<Body
				style={{ background: PAGE, margin: 0, padding: 0, fontFamily: UI }}
			>
				<table
					role="presentation"
					width="100%"
					cellPadding={0}
					cellSpacing={0}
					border={0}
					bgcolor={PAGE}
					style={{ background: PAGE }}
				>
					<tbody>
						<tr>
							<td
								align="center"
								className="aside-outer"
								style={{ padding: "40px 16px" }}
							>
								<table
									role="presentation"
									width="100%"
									cellPadding={0}
									cellSpacing={0}
									border={0}
									style={{ maxWidth: 560 }}
								>
									<tbody>
										<tr>
											<td
												bgcolor={GREEN}
												className="aside-head"
												style={{
													background: GREEN,
													borderRadius: "16px 16px 0 0",
													padding: "24px 32px",
												}}
											>
												<Wordmark productName={productName} />
											</td>
										</tr>
										<tr>
											<td
												bgcolor="#FFFFFF"
												className="aside-body"
												style={{
													background: "#FFFFFF",
													borderRadius: "0 0 16px 16px",
													padding: "32px 32px 40px",
													fontFamily: UI,
													color: GREEN,
												}}
											>
												{face === "none" ? null : (
													<FaceCircle
														name={faceName ?? productName}
														faceSrc={faceSrc}
													/>
												)}
												{children}
											</td>
										</tr>
									</tbody>
								</table>
								<EmailFooter productName={productName} />
							</td>
						</tr>
					</tbody>
				</table>
			</Body>
		</Html>
	);
}

export function PillButton({ href, label }: { href: string; label: string }) {
	return (
		<table role="presentation" cellPadding={0} cellSpacing={0} border={0}>
			<tbody>
				<tr>
					<td bgcolor={LIME} style={{ background: LIME, borderRadius: 999 }}>
						<a
							href={href}
							style={{
								display: "inline-block",
								color: GREEN,
								fontFamily: UI,
								fontWeight: 700,
								fontSize: 15,
								lineHeight: "20px",
								padding: "14px 24px",
								textDecoration: "none",
							}}
						>
							{label}
						</a>
					</td>
				</tr>
			</tbody>
		</table>
	);
}
