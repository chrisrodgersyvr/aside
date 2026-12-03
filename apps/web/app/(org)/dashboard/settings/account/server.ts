"use server";

import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import { users } from "@cap/database/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function updateProfileName(name: string) {
	const currentUser = await getCurrentUser();
	if (!currentUser) throw new Error("Unauthorized");

	const trimmed = name.trim();
	if (trimmed.length === 0 || trimmed.length > 100) {
		throw new Error("Enter a name up to 100 characters");
	}

	await db()
		.update(users)
		.set({ name: trimmed })
		.where(eq(users.id, currentUser.id));

	revalidatePath("/dashboard", "layout");
}
