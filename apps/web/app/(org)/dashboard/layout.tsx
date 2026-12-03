import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import { findPendingOrganizationInviteId } from "@cap/database/organization-pointer";
import { redirect } from "next/navigation";
import { AuthContextProvider } from "@/app/Layout/AuthContext";
import { resolveCurrentUser } from "@/app/Layout/current-user";
import { runPromise } from "@/lib/server";
import { AsideShell } from "./_components/AsideShell";
import { DashboardContexts } from "./Contexts";
import { UploadingProvider } from "./caps/UploadingContext";
import { getDashboardData } from "./dashboard-data";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const user = await getCurrentUser();
	if (!user) redirect("/login");

	const pendingInviteId = await findPendingOrganizationInviteId(
		db(),
		user.email,
	);
	if (pendingInviteId) redirect(`/invite/${pendingInviteId}`);

	const { activeOrganization } = await getDashboardData(user);

	return (
		<AuthContextProvider user={runPromise(resolveCurrentUser)}>
			<UploadingProvider>
				<DashboardContexts activeOrganization={activeOrganization}>
					<AsideShell>{children}</AsideShell>
				</DashboardContexts>
			</UploadingProvider>
		</AuthContextProvider>
	);
}
