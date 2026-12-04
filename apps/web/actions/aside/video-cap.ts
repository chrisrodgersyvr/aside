"use server";

import { videoCapStatus } from "@cap/database/aside-limits";
import { getCurrentUser } from "@cap/database/auth/session";

// Read by the upload button just before it creates a video, so a library
// that filled up in another tab still gets the friendly prompt.
export async function getVideoCapStatus() {
	const user = await getCurrentUser();
	if (!user) throw new Error("Unauthorized");
	return videoCapStatus(user.id);
}
