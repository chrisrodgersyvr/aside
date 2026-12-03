import { db } from "@cap/database";
import { nanoId } from "@cap/database/helpers";
import { notifications, users, videos } from "@cap/database/schema";
import type { Notification } from "@cap/web-api-contract";
import { Video } from "@cap/web-domain";
import { and, eq, sql } from "drizzle-orm";

export type NotificationType = Notification["type"];

type ViewNotificationInput = {
	type: "view";
	videoId: string;
	authorId: string;
};

export async function createNotification(input: ViewNotificationInput) {
	const [owner] = await db()
		.select({
			id: users.id,
			activeOrganizationId: users.activeOrganizationId,
		})
		.from(videos)
		.innerJoin(users, eq(users.id, videos.ownerId))
		.where(eq(videos.id, Video.VideoId.make(input.videoId)))
		.limit(1);

	if (!owner?.activeOrganizationId || owner.id === input.authorId) return;

	const [existing] = await db()
		.select({ id: notifications.id })
		.from(notifications)
		.where(
			and(
				eq(notifications.type, "view"),
				eq(notifications.recipientId, owner.id),
				eq(notifications.videoId, input.videoId),
				sql`JSON_EXTRACT(${notifications.data}, '$.authorId') = ${input.authorId}`,
			),
		)
		.limit(1);
	if (existing) return;

	const { type, ...data } = input;
	const notificationId = nanoId();
	await db().insert(notifications).values({
		id: notificationId,
		orgId: owner.activeOrganizationId,
		recipientId: owner.id,
		type,
		data,
		videoId: input.videoId,
	});
	return { success: true, notificationId };
}
