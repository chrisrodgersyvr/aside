import { Heading, Text } from "@react-email/components";
import {
	bodyText,
	DISPLAY,
	EmailPage,
	GREEN,
	MUTED,
	mutedText,
	PillButton,
} from "./components/aside-email";

export function OrganizationInvite({
	url = "",
	senderName = "Someone",
	faceSrc,
	productName = "Aside",
}: {
	email?: string;
	url: string;
	senderName?: string;
	faceSrc?: string | null;
	productName?: string;
}) {
	const firstName = senderName.split(" ")[0] || senderName;
	return (
		<EmailPage
			preview={`${firstName} invited you to ${productName}.`}
			productName={productName}
			faceSrc={faceSrc}
			faceName={firstName}
		>
			<Heading
				as="h1"
				style={{
					fontFamily: DISPLAY,
					fontWeight: 800,
					fontSize: 28,
					lineHeight: "32px",
					letterSpacing: "-0.03em",
					margin: "0 0 12px",
					color: GREEN,
				}}
			>
				{`${firstName} invited you to ${productName}.`}
			</Heading>
			<Text style={{ ...bodyText, margin: "0 0 24px" }}>
				{`${productName} sends short walkthroughs as one link. You will sign in with an email code.`}
			</Text>
			<PillButton href={url} label="Accept invite" />
			<Text style={{ ...mutedText, margin: "24px 0 4px" }}>
				Or open this link in your browser:
			</Text>
			<Text
				style={{
					...mutedText,
					color: MUTED,
					wordBreak: "break-all",
				}}
			>
				{url.replace(/^https?:\/\//, "")}
			</Text>
		</EmailPage>
	);
}

export default OrganizationInvite;
