import type { videos } from "@cap/database/schema";
import type { ImageUpload, User } from "@cap/web-domain";

export type VideoData = Pick<
	typeof videos.$inferSelect,
	| "id"
	| "name"
	| "createdAt"
	| "metadata"
	| "public"
	| "source"
	| "width"
	| "height"
	| "duration"
	| "transcriptionStatus"
	| "skipProcessing"
	| "jobStatus"
> & {
	owner: VideoOwner;
	hasActiveUpload?: boolean;
};

export type VideoOwner = {
	id: User.UserId;
	name?: string | null;
	image?: ImageUpload.ImageUrl | null;
};
