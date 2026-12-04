import { getCurrentUser } from "@cap/database/auth/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getWaitlistOverview } from "@/actions/aside/waitlist";
import { listWorkspacePeople } from "@/actions/organization/workspace-people";
import { Settings } from "./Settings";

export const metadata: Metadata = {
	title: "Settings",
};

export default async function SettingsPage() {
	const user = await getCurrentUser();
	if (!user) redirect("/login");
	const [people, waitlist] = await Promise.all([
		listWorkspacePeople().catch(() => []),
		getWaitlistOverview().catch(() => null),
	]);

	return <Settings people={people} waitlist={waitlist} />;
}
