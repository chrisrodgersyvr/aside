import { getCurrentUser } from "@cap/database/auth/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { listWorkspacePeople } from "@/actions/organization/workspace-people";
import { Settings } from "./Settings";

export const metadata: Metadata = {
	title: "Settings",
};

export default async function SettingsPage() {
	const user = await getCurrentUser();
	if (!user) redirect("/login");
	const people = await listWorkspacePeople().catch(() => []);

	return <Settings people={people} />;
}
