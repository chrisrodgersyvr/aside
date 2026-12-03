import { db } from "@cap/database";
import type { userSelectProps } from "@cap/database/auth/session";
import { resolveOrCreateActiveOrganization } from "@cap/database/organization-pointer";
import type { organizations, spaces, users } from "@cap/database/schema";
import type { ImageUpload } from "@cap/web-domain";
import type { OrganizationRole, SpaceRole } from "@/lib/permissions/roles";

export type Organization = {
	organization: Pick<typeof organizations.$inferSelect, "id" | "name">;
};

export type OrganizationSettings = NonNullable<
	(typeof organizations.$inferSelect)["settings"]
>;

export type Spaces = Omit<
	typeof spaces.$inferSelect,
	"createdAt" | "updatedAt" | "iconUrl" | "password"
> & {
	memberCount: number;
	videoCount: number;
	iconUrl: ImageUpload.ImageUrl | null;
	hasPassword: boolean;
	currentUserRole: OrganizationRole | SpaceRole | null;
	currentUserCanManage: boolean;
};

export type UserPreferences = (typeof users.$inferSelect)["preferences"];

export async function getDashboardData(
	user: typeof userSelectProps,
): Promise<{ activeOrganization: Organization | null }> {
	const active = await resolveOrCreateActiveOrganization(db(), user);
	if (!active) return { activeOrganization: null };
	return {
		activeOrganization: {
			organization: { id: active.id, name: active.name },
		},
	};
}
