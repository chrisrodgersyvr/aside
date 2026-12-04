import "@/app/globals.css";
import { buildEnv } from "@cap/env";
import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import type { PropsWithChildren } from "react";
import { AsideUpdateBar } from "@/components/AsideUpdateBar";
import { PRODUCT_NAME, PRODUCT_TAGLINE } from "@/lib/brand";

const displayFont = Bricolage_Grotesque({
	subsets: ["latin"],
	weight: ["500", "800"],
	variable: "--font-display",
	display: "swap",
});

const uiFont = Hanken_Grotesk({
	subsets: ["latin"],
	weight: ["400", "500", "600", "700"],
	variable: "--font-ui",
	display: "swap",
});

export const metadata: Metadata = {
	metadataBase: new URL(buildEnv.NEXT_PUBLIC_WEB_URL),
	title: {
		default: PRODUCT_NAME,
		template: `%s - ${PRODUCT_NAME}`,
	},
	description: PRODUCT_TAGLINE,
	openGraph: {
		title: PRODUCT_NAME,
		description: PRODUCT_TAGLINE,
		type: "website",
		siteName: PRODUCT_NAME,
		images: [{ url: "/og.png", width: 1200, height: 630 }],
	},
	twitter: {
		card: "summary_large_image",
		title: PRODUCT_NAME,
		description: PRODUCT_TAGLINE,
		images: ["/og.png"],
	},
};

export default function RootLayout({ children }: PropsWithChildren) {
	return (
		<html
			className={`${uiFont.className} ${uiFont.variable} ${displayFont.variable}`}
			lang="en"
		>
			<head>
				<link
					rel="apple-touch-icon"
					sizes="180x180"
					href="/apple-touch-icon.png"
				/>
				<link
					rel="icon"
					type="image/png"
					sizes="32x32"
					href="/favicon-32x32.png"
				/>
				<link
					rel="icon"
					type="image/png"
					sizes="16x16"
					href="/favicon-16x16.png"
				/>
				<link rel="manifest" href="/site.webmanifest" />
				<link rel="shortcut icon" href="/favicon.ico" />
				<meta name="msapplication-TileColor" content="#0D2A1B" />
				<meta name="theme-color" content="#0D2A1B" />
			</head>
			<body>
				<main className="w-full">{children}</main>
				<AsideUpdateBar />
			</body>
		</html>
	);
}
