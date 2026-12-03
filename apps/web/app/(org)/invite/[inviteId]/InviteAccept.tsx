"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
	AuthNotice,
	authPrimaryClass,
	authQuietClass,
} from "../../_components/auth-frame";

type InviteAcceptProps = {
	inviteId: string;
	inviterName: string;
	invitedEmail: string;
	signedInEmail: string | null;
};

export function InviteAccept({
	inviteId,
	inviterName,
	invitedEmail,
	signedInEmail,
}: InviteAcceptProps) {
	const router = useRouter();
	const [pending, setPending] = useState<"accept" | "decline" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const wrongAccount =
		signedInEmail !== null &&
		signedInEmail.toLowerCase() !== invitedEmail.toLowerCase();

	const respond = async (action: "accept" | "decline") => {
		setError(null);
		setPending(action);
		try {
			const response = await fetch(`/api/invite/${action}`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ inviteId }),
			});
			if (response.ok) {
				router.push(action === "accept" ? "/dashboard" : "/login");
				router.refresh();
				return;
			}
			setError(
				action === "accept"
					? "Could not accept the invitation. It may have been withdrawn."
					: "Could not decline the invitation. Try again.",
			);
		} catch {
			setError("Something went wrong. Try again.");
		}
		setPending(null);
	};

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-3">
				<span className="aside-label text-[var(--aside-muted)]">
					Invitation
				</span>
				<h1 className="aside-display text-[44px] leading-[44px] tracking-[-0.04em] lg:text-[56px] lg:leading-[56px]">
					{inviterName} invited you.
				</h1>
				<p className="text-base leading-6 text-[var(--aside-muted)]">
					Join to record walkthroughs and see the ones {inviterName} sends you.
					The invitation is for{" "}
					<span className="font-semibold break-all text-[var(--aside-green)]">
						{invitedEmail}
					</span>
					.
				</p>
			</div>
			{wrongAccount && (
				<AuthNotice>
					You are signed in as {signedInEmail}. Sign out and sign in as{" "}
					{invitedEmail} to accept.
				</AuthNotice>
			)}
			{error && <AuthNotice>{error}</AuthNotice>}
			{signedInEmail === null ? (
				<Link
					href={`/login?next=/invite/${inviteId}&email=${encodeURIComponent(invitedEmail)}`}
					className={authPrimaryClass}
				>
					Sign in to accept
				</Link>
			) : (
				<>
					<button
						type="button"
						onClick={() => respond("accept")}
						disabled={pending !== null || wrongAccount}
						className={authPrimaryClass}
					>
						{pending === "accept" ? "Joining" : "Accept invitation"}
					</button>
					<button
						type="button"
						onClick={() => respond("decline")}
						disabled={pending !== null || wrongAccount}
						className={`${authQuietClass} self-start`}
					>
						{pending === "decline" ? "Declining" : "Decline"}
					</button>
				</>
			)}
		</div>
	);
}
