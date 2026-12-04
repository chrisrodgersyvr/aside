import { Heading, Text } from "@react-email/components";
import {
	bodyText,
	DISPLAY,
	EmailPage,
	GREEN,
	LIME,
	mutedText,
} from "./components/aside-email";

export function OTPEmail({
	code = "",
	productName = "Aside",
}: {
	email?: string;
	code: string;
	productName?: string;
}) {
	return (
		<EmailPage
			preview={`Your ${productName} code: ${code}`}
			productName={productName}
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
				Your sign-in code
			</Heading>
			<Text style={bodyText}>Enter this code to sign in.</Text>
			<table
				role="presentation"
				width="100%"
				cellPadding={0}
				cellSpacing={0}
				border={0}
				style={{ margin: "8px 0 24px" }}
			>
				<tbody>
					<tr>
						<td
							align="center"
							className="aside-code"
							bgcolor={GREEN}
							style={{
								background: GREEN,
								borderRadius: 999,
								padding: "20px 12px",
								fontFamily: DISPLAY,
								fontWeight: 800,
								fontSize: 40,
								lineHeight: "44px",
								letterSpacing: "0.22em",
								color: LIME,
								whiteSpace: "nowrap",
							}}
						>
							<span style={{ color: LIME, paddingLeft: "0.22em" }}>{code}</span>
						</td>
					</tr>
				</tbody>
			</table>
			<Text style={mutedText}>
				The code expires in 10 minutes. If you did not ask for it, ignore this
				email.
			</Text>
			<Text style={mutedText}>
				How Aside handles your videos:{" "}
				<a href="https://sendaside.com/privacy" style={{ color: GREEN }}>
					sendaside.com/privacy
				</a>
			</Text>
		</EmailPage>
	);
}

export default OTPEmail;
