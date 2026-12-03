"use client";

import { redirect } from "next/navigation";
import { useCurrentUser } from "@/app/Layout/AuthContext";
import { DashboardContext, type SharedContext } from "./DashboardContext";

export { useDashboardContext } from "./DashboardContext";

export function DashboardContexts({
	children,
	activeOrganization,
}: {
	children: React.ReactNode;
	activeOrganization: SharedContext["activeOrganization"];
}) {
	const user = useCurrentUser();
	if (!user) redirect("/login");

	return (
		<DashboardContext.Provider value={{ activeOrganization, user }}>
			{children}
		</DashboardContext.Provider>
	);
}
