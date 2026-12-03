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
	const [searchParams, session] = await Promise.all([
		props.searchParams,
		getCurrentUser(),
	]);
	const error = Array.isArray(searchParams.error)
		? searchParams.error[0]
		: searchParams.error;

	if (session && error !== "SignupBlocked") {
		redirect(getSafeNextPath(searchParams.next, serverEnv().WEB_URL));
	}

	return (
		<AuthFrame>
			<LoginForm />
		</AuthFrame>
	);
}
