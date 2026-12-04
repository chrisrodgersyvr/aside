"use client";

import type { ImageUpload } from "@cap/web-domain";
import { useMutation } from "@tanstack/react-query";
import { Effect, Option } from "effect";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import {
	inviteFromWaitlist,
	type WaitlistOverview,
} from "@/actions/aside/waitlist";
import {
	inviteToWorkspace,
	removeWorkspaceInvite,
	removeWorkspaceMember,
	type WorkspacePerson,
} from "@/actions/organization/workspace-people";
import { SourceNotice } from "@/components/SourceNotice";
import { useEffectMutation, useRpcClient } from "@/lib/EffectRuntime";
import { useDashboardContext } from "../../Contexts";
import { ProfileImage } from "./components/ProfileImage";
import { updateProfileName } from "./server";

const fieldClass =
	"px-5 w-full h-14 text-base leading-6 bg-white rounded-2xl outline-none transition-shadow shadow-[inset_0_0_0_1px_rgba(13,42,27,0.14)] placeholder:text-[#8a968c] focus:shadow-[inset_0_0_0_2px_var(--aside-green)] disabled:bg-[var(--aside-field)] disabled:text-[var(--aside-ink-soft)]";
const primaryButtonClass =
	"aside-pill px-8 h-14 text-base font-bold leading-6 whitespace-nowrap rounded-full bg-[var(--aside-lime)] text-[var(--aside-green)] transition-[filter] hover:brightness-95 disabled:bg-[var(--aside-lime)]/55 disabled:text-[var(--aside-green)]/60 disabled:hover:brightness-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2 focus-visible:ring-offset-white";
const quietButtonClass =
	"aside-pill px-5 h-11 text-sm font-semibold whitespace-nowrap rounded-full bg-white transition-colors shadow-[inset_0_0_0_1px_rgba(13,42,27,0.2)] hover:bg-[var(--aside-row-on)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]";

function Section({
	title,
	hint,
	children,
}: {
	title: string;
	hint?: string;
	children: React.ReactNode;
}) {
	return (
		<section className="flex flex-col gap-4 lg:flex-row lg:gap-14">
			<div className="flex flex-col gap-1 shrink-0 lg:w-[208px]">
				<h2 className="aside-library-display text-2xl leading-8 tracking-[-0.02em]">
					{title}
				</h2>
				{hint && (
					<p className="text-sm leading-5 text-[var(--aside-ink-soft)]">
						{hint}
					</p>
				)}
			</div>
			<div className="flex flex-col flex-1 gap-6 p-6 min-w-0 bg-white rounded-3xl sm:p-8">
				{children}
			</div>
		</section>
	);
}

function FieldLabel({ id, children }: { id: string; children: string }) {
	return (
		<label htmlFor={id} className="text-sm font-semibold leading-5">
			{children}
		</label>
	);
}

export const Settings = ({
	people,
	waitlist,
}: {
	people: WorkspacePerson[];
	waitlist: WaitlistOverview | null;
}) => {
	const router = useRouter();
	const { user } = useDashboardContext();
	const rpc = useRpcClient();
	const nameId = useId();
	const emailId = useId();
	const inviteId = useId();
	const [name, setName] = useState(user.name ?? "");
	const [inviteEmail, setInviteEmail] = useState("");
	const initialImage = user.imageUrl;
	const [imageOverride, setImageOverride] = useState<
		ImageUpload.ImageUrl | null | undefined
	>(undefined);
	const imagePreview =
		imageOverride !== undefined ? imageOverride : initialImage;

	useEffect(() => {
		if (imageOverride !== undefined && imageOverride === initialImage) {
			setImageOverride(undefined);
		}
	}, [initialImage, imageOverride]);

	const saveName = useMutation({
		mutationFn: () => updateProfileName(name),
		onSuccess: () => {
			toast.success("Name saved");
			router.refresh();
		},
		onError: (error) =>
			toast.error(error instanceof Error ? error.message : "Could not save"),
	});

	const uploadImage = useEffectMutation({
		mutationFn: Effect.fn(function* (file: File) {
			const arrayBuffer = yield* Effect.promise(() => file.arrayBuffer());
			yield* rpc.UserUpdate({
				id: user.id,
				image: Option.some({
					data: new Uint8Array(arrayBuffer),
					contentType: file.type,
					fileName: file.name,
				}),
			});
		}),
		onSuccess: () => {
			setImageOverride(undefined);
			toast.success("Photo updated");
			router.refresh();
		},
		onError: () => {
			setImageOverride(undefined);
			toast.error("Could not upload the photo");
		},
	});

	const removeImage = useEffectMutation({
		mutationFn: () => rpc.UserUpdate({ id: user.id, image: Option.none() }),
		onSuccess: () => {
			setImageOverride(null);
			toast.success("Photo removed");
			router.refresh();
		},
		onError: () => {
			setImageOverride(initialImage);
			toast.error("Could not remove the photo");
		},
	});

	const invite = useMutation({
		mutationFn: () => inviteToWorkspace(inviteEmail),
		onSuccess: () => {
			toast.success("Invite sent");
			setInviteEmail("");
			router.refresh();
		},
		onError: (error) =>
			toast.error(
				error instanceof Error ? error.message : "Could not send the invite",
			),
	});

	const remove = useMutation({
		mutationFn: async (person: WorkspacePerson) => {
			const id = person.key.split(":")[1] ?? "";
			if (person.kind === "invite") await removeWorkspaceInvite(id);
			else await removeWorkspaceMember(id);
		},
		onSuccess: () => router.refresh(),
		onError: () => toast.error("Could not remove them"),
	});

	const imageBusy = uploadImage.isPending || removeImage.isPending;
	const trimmedName = name.trim();

	return (
		<main className="flex flex-col flex-1 gap-10 px-4 pb-10 sm:px-12 lg:gap-14">
			<header className="flex overflow-hidden flex-col gap-4 justify-between p-6 rounded-3xl aside-grain bg-[var(--aside-green)] text-[var(--aside-ink)] sm:flex-row sm:items-center sm:px-12 sm:py-8">
				<div className="flex flex-col gap-1">
					<h1 className="aside-library-display text-[44px] leading-[48px] tracking-[-0.03em]">
						Settings
					</h1>
					<p className="text-base leading-6 text-[#EEF5E4] break-all">
						Signed in as {user.email}
					</p>
				</div>
				<button
					type="button"
					className="aside-pill self-start px-6 h-11 text-sm font-semibold leading-5 rounded-full transition-colors sm:self-auto border border-[var(--aside-lime)] text-[var(--aside-lime)] hover:bg-[#1c3d2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-lime)]"
					onClick={() => signOut({ callbackUrl: "/login" })}
				>
					Sign out
				</button>
			</header>

			<Section title="Profile" hint="How you appear to the people you send to.">
				<ProfileImage
					initialPreviewUrl={imagePreview}
					onChange={(file) => {
						if (file && !imageBusy) uploadImage.mutate(file);
					}}
					onRemove={() => {
						if (imageBusy) return;
						setImageOverride(null);
						removeImage.mutate();
					}}
					disabled={imageBusy}
					isUploading={uploadImage.isPending}
					isRemoving={removeImage.isPending}
					userName={user.name}
				/>
				<form
					className="flex flex-col gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						saveName.mutate();
					}}
				>
					<FieldLabel id={nameId}>Name</FieldLabel>
					<div className="flex flex-col gap-3 sm:flex-row">
						<input
							id={nameId}
							type="text"
							value={name}
							maxLength={100}
							autoComplete="name"
							onChange={(event) => setName(event.target.value)}
							className={fieldClass}
						/>
						<button
							type="submit"
							className={primaryButtonClass}
							disabled={
								!trimmedName || trimmedName === user.name || saveName.isPending
							}
						>
							{saveName.isPending ? "Saving" : "Save"}
						</button>
					</div>
				</form>
				<div className="flex flex-col gap-2">
					<FieldLabel id={emailId}>Email</FieldLabel>
					<input
						id={emailId}
						type="email"
						value={user.email}
						disabled
						readOnly
						className={fieldClass}
					/>
				</div>
			</Section>

			<Section
				title="People"
				hint="People you invite join your workspace. They get an email with a link."
			>
				<form
					className="flex flex-col gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						invite.mutate();
					}}
				>
					<FieldLabel id={inviteId}>Invite by email</FieldLabel>
					<div className="flex flex-col gap-3 sm:flex-row">
						<input
							id={inviteId}
							type="email"
							value={inviteEmail}
							required
							placeholder="name@example.com"
							autoComplete="off"
							onChange={(event) => setInviteEmail(event.target.value)}
							className={fieldClass}
						/>
						<button
							type="submit"
							className={primaryButtonClass}
							disabled={!inviteEmail.trim() || invite.isPending}
						>
							{invite.isPending ? "Sending" : "Send invite"}
						</button>
					</div>
				</form>
				<ul className="flex flex-col">
					{people.map((person) => (
						<li
							key={person.key}
							className="flex gap-3 items-center py-3 border-t border-[var(--aside-page)]"
						>
							<span
								aria-hidden
								className="flex justify-center items-center text-sm font-bold rounded-full size-10 shrink-0 bg-[var(--aside-row-on)]"
							>
								{(person.name || person.email).slice(0, 1).toUpperCase()}
							</span>
							<div className="flex flex-col flex-1 min-w-0">
								<span className="text-base font-semibold leading-6 truncate">
									{person.name || person.email}
									{person.isYou ? " (you)" : ""}
								</span>
								{person.name && (
									<span className="text-sm leading-5 truncate text-[var(--aside-ink-soft)]">
										{person.email}
									</span>
								)}
							</div>
							<span
								className={`text-sm font-semibold leading-5 ${
									person.kind === "invite"
										? "text-[var(--aside-green)]"
										: "text-[var(--aside-ink-soft)]"
								}`}
							>
								{person.kind === "invite" ? "Invited" : "Active"}
							</span>
							{person.canRemove && (
								<button
									type="button"
									className={quietButtonClass}
									disabled={remove.isPending}
									onClick={() => remove.mutate(person)}
								>
									Remove
								</button>
							)}
						</li>
					))}
				</ul>
			</Section>

			{waitlist && <Waitlist overview={waitlist} />}

			<SourceNotice className="mt-6 text-[var(--aside-muted)]" />
		</main>
	);
};

const waitlistDate = (iso: string) =>
	new Date(iso).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		year: "numeric",
	});

// Only the owner gets this section. Invites from here never use an open spot.
function Waitlist({ overview }: { overview: WaitlistOverview }) {
	const router = useRouter();
	const { used, limit } = overview.openSignups;
	const waiting = overview.entries.filter((entry) => !entry.invitedAt).length;
	const invite = useMutation({
		mutationFn: (id: string) => inviteFromWaitlist(id),
		onSuccess: () => {
			toast.success("Invite sent");
			router.refresh();
		},
		onError: (error) =>
			toast.error(
				error instanceof Error ? error.message : "Could not send the invite",
			),
	});

	return (
		<Section
			title="Waitlist"
			hint={`Open signup: ${Math.min(used, limit)} of ${limit} spots taken. Your invites skip the line and never use a spot.`}
		>
			{overview.entries.length === 0 ? (
				<p className="text-base leading-6 text-[var(--aside-ink-soft)]">
					Nobody is waiting.
					{used >= limit
						? " The sign-in page offers the waitlist while every spot is taken."
						: " The waitlist opens once every spot is taken."}
				</p>
			) : (
				<>
					<p className="text-sm font-semibold leading-5">
						{waiting === 0
							? "Everyone here has an invite."
							: `${waiting} waiting`}
					</p>
					<ul className="flex flex-col">
						{overview.entries.map((entry) => (
							<li
								key={entry.id}
								className="flex gap-3 items-center py-3 border-t border-[var(--aside-page)]"
							>
								<div className="flex flex-col flex-1 min-w-0">
									<span className="text-base font-semibold leading-6 truncate">
										{entry.email}
									</span>
									<span className="text-sm leading-5 text-[var(--aside-ink-soft)]">
										Joined {waitlistDate(entry.createdAt)}
									</span>
								</div>
								{entry.invitedAt ? (
									<span className="text-sm font-semibold leading-5 text-[var(--aside-ink-soft)]">
										Invited {waitlistDate(entry.invitedAt)}
									</span>
								) : (
									<button
										type="button"
										className={quietButtonClass}
										disabled={invite.isPending}
										onClick={() => invite.mutate(entry.id)}
									>
										{invite.isPending && invite.variables === entry.id
											? "Sending"
											: "Invite"}
									</button>
								)}
							</li>
						))}
					</ul>
				</>
			)}
		</Section>
	);
}
