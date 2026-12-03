import { getCurrentUser } from "@cap/database/auth/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
	const user = await getCurrentUser();
	redirect(user ? "/dashboard/caps" : "/login");
}
