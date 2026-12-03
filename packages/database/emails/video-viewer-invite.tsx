import { Heading, Img, Link, Text } from "@react-email/components";
import {
	DISPLAY,
	EmailPage,
	GREEN,
	MUTED,
	mutedText,
	PillButton,
	UI,
} from "./components/aside-email";

export function VideoViewerInvite({
	email,
	videoName,
	url,
	senderName = "Someone",
	thumbnailSrc,
	productName = "Aside",
}: {
	email: string;
	videoName: string;
	url: string;
	senderName?: string;
	thumbnailSrc?: string | null;
	productName?: string;
	sentFrom?: string;
}) {
	const firstName = senderName.split(" ")[0] || senderName;
	const lowerName = productName.toLowerCase();
	const headline = `${firstName} sent you an ${lowerName}: ${videoName}`;
	return (
		<EmailPage preview={headline} productName={productName} face="none">
			<Text
				style={{
					margin: 0,
					fontFamily: UI,
					fontSize: 16,
					lineHeight: "24px",
					fontWeight: 700,
					color: GREEN,
				}}
			>
				{headline}
			</Text>
			<Text style={{ ...mutedText, margin: "4px 0 24px" }}>
				{`${senderName} via ${productName} to ${email}`}
			</Text>
			{thumbnailSrc ? (
				<Link href={url}>
					<Img
						src={thumbnailSrc}
						width="496"
						alt={`${senderName} on the edge of the video`}
						style={{ display: "block", width: "100%", height: "auto" }}
					/>
				</Link>
			) : null}
			<Heading
				as="h1"
				style={{
					fontFamily: DISPLAY,
					fontWeight: 800,
					fontSize: 30,
					lineHeight: "34px",
					letterSpacing: "-0.03em",
					margin: "32px 0 24px",
					color: GREEN,
				}}
			>
				{videoName}
			</Heading>
			<PillButton href={url} label={`Watch the ${lowerName}`} />
			<Text
				style={{
					...mutedText,
					margin: "24px 0 0",
					fontSize: 14,
					lineHeight: "20px",
					color: MUTED,
				}}
			>
				This button signs you in once and opens the video. It works for 7 days.
				If it has expired, open the link and ask for a new code. Only people{" "}
				{firstName} adds can open it.
			</Text>
		</EmailPage>
	);
}

export default VideoViewerInvite;
