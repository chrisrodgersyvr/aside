import Link from "next/link";
import {
	AuthFrame,
	authPrimaryClass,
} from "@/app/(org)/_components/auth-frame";

export default function NotFound() {
	return (
		<AuthFrame headline="Page not found." compact>
			<div className="flex flex-col gap-6">
				<p className="text-xl leading-7 text-[var(--aside-green)]">
					The link may be wrong, or the aside may have been removed.
				</p>
				<Link href="/" className={authPrimaryClass}>
					Go to Aside
				</Link>
			</div>
		</AuthFrame>
	);
}
