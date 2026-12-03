import Link from "next/link";
import { ShareState, shareStateButtonClass } from "./_components/ShareState";

export default function VideoNotFound() {
	return (
		<ShareState
			title="This aside is gone"
			lede="It was deleted, or the link is missing a few characters."
		>
			<Link href="/" className={shareStateButtonClass}>
				Go to Aside
			</Link>
		</ShareState>
	);
}
