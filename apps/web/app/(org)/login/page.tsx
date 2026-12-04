import { selfServeStatus } from "@cap/database/aside-limits";
import { getCurrentUser } from "@cap/database/auth/session";
import { serverEnv } from "@cap/env";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame } from "../_components/auth-frame";
import { getSafeNextPath } from "../safe-next";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Sign in" };

export const dynamic = "force-dynamic";

export default async function LoginPage(props: {
	searchParams: Promise<{
		next?: string | string[];
		error?: string | string[];
	}>;
}) {
	const [searchParams, session, openSignup] = await Promise.all([
		props.searchParams,
		getCurrentUser(),
		selfServeStatus().catch(() => ({ full: false })),
	]);
	const error = Array.isArray(searchParams.error)
		? searchParams.error[0]
		: searchParams.error;

	if (session && error !== "SignupBlocked" && error !== "AsideFull") {
		redirect(getSafeNextPath(searchParams.next, serverEnv().WEB_URL));
	}

	return (
		<AuthFrame showCoffee>
			<LoginForm full={openSignup.full} />
		</AuthFrame>
	);
}
