import { db } from "@cap/database";
import { s3Buckets, users, videos } from "@cap/database/schema";
import type { User, Video } from "@cap/web-domain";
import { and, eq, isNull, sql } from "drizzle-orm";
import {
	applyMediaInputPolicyStrike,
	readMediaInputPolicyState,
} from "@/lib/media-processing-policy";
import { userPreferencesObject } from "@/lib/user-preferences-sql";

export async function recordMediaInputPolicyStrike(input: {
	videoId: Video.VideoId;
	now?: Date;
}): Promise<{ recorded: boolean; suspended: boolean } | null> {
	const [video] = await db()
		.select({ ownerId: videos.ownerId })
		.from(videos)
		.where(eq(videos.id, input.videoId))
		.limit(1);
	if (!video) return null;
	const ownerId = video.ownerId;
	const at = (input.now ?? new Date()).getTime();

	const result = await db().transaction(async (tx) => {
		const [user] = await tx
			.select({ email: users.email, preferences: users.preferences })
			.from(users)
			.where(eq(users.id, ownerId))
			.limit(1)
			.for("update");
		if (!user) return null;
		const outcome = applyMediaInputPolicyStrike(
			readMediaInputPolicyState(user.preferences),
			{ at, videoId: input.videoId },
		);
		await tx
			.update(users)
			.set({
				preferences: sql`JSON_SET(${userPreferencesObject()}, '$.mediaInputPolicy', CAST(${JSON.stringify(outcome.state)} AS JSON))`,
			})
			.where(eq(users.id, ownerId));
		if (outcome.state.suspendedAt) {
			await tx
				.update(s3Buckets)
				.set({ active: false })
				.where(
					and(
						eq(s3Buckets.ownerId, ownerId),
						isNull(s3Buckets.organizationId),
						eq(s3Buckets.active, true),
					),
				);
		}
		return { ...outcome, email: user.email };
	});
	if (!result) return null;

	if (result.newlySuspended) {
		console.error("[media-input-policy] processing suspended", {
			userId: ownerId,
			action: "suspend_media_processing",
			outcome: "applied",
			reason: "input_policy_strikes",
			videoId: input.videoId,
			clientIp: null,
		});
	}
	return {
		recorded: result.recorded,
		suspended: result.state.suspendedAt !== undefined,
	};
}
