"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, Copy, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import {
	getVideoSharing,
	revokeVideoAccess,
	setVideoAllowDownload,
	setVideoLinkExpiry,
	setVideoSharingMode,
} from "@/actions/videos/sharing";
import {
	inviteVideoViewer,
	revokeVideoViewer,
} from "@/actions/videos/viewer-invites";
import type { LinkExpiryOption } from "@/lib/link-expiry";
import type { SharingMode, SharingState } from "@/lib/sharing-state";
import {
	copyRichVideoLink,
	videoPreviewImageUrl,
} from "@/lib/video-share-clipboard";
import { videoShareUrl } from "@/lib/video-share-url";
import { usePublicEnv } from "@/utils/public-env";

type Props = {
	videoId: Parameters<typeof getVideoSharing>[0];
	title: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onChanged: () => void;
};

const MODES: { value: SharingMode; label: string; line: string }[] = [
	{
		value: "private",
		label: "Only you",
		line: "Nobody else can open the link.",
	},
	{
		value: "link",
		label: "Anyone with the link",
		line: "Anyone who has the link can watch, no sign-in.",
	},
	{
		value: "people",
		label: "Specific people",
		line: "Only the people you add can watch. They sign in with an email code.",
	},
];

const EXPIRY_CHOICES: { value: LinkExpiryOption; label: string }[] = [
	{ value: "never", label: "Never" },
	{ value: "1d", label: "1 day" },
	{ value: "7d", label: "7 days" },
	{ value: "30d", label: "30 days" },
];

const formatShort = (iso: string) =>
	new Date(iso).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
	});

const shortUrl = (url: string) =>
	url.replace(/^https?:\/\//, "").replace(/\/$/, "");

const formatWhen = (iso: string) =>
	new Date(iso).toLocaleString("en-US", {
		weekday: "short",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	});

const sectionTitle =
	"text-sm font-semibold tracking-[0.02em] text-[var(--aside-green)]";
const hintClass = "text-sm leading-5 text-[var(--aside-green)]/80";
const focusRing =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]";
const pillButton = clsx(
	"inline-flex gap-2 justify-center items-center px-5 h-11 text-sm font-semibold rounded-full transition-colors disabled:opacity-50",
	focusRing,
);

export function ShareSheet({
	videoId,
	title,
	open,
	onOpenChange,
	onChanged,
}: Props) {
	const queryClient = useQueryClient();
	const { webUrl } = usePublicEnv();
	const shareUrl = videoShareUrl(webUrl, videoId);
	const queryKey = ["video-sharing", videoId] as const;
	const emailId = useId();
	const linkId = useId();
	const downloadLabelId = useId();
	const downloadHintId = useId();

	const [picked, setPicked] = useState<SharingMode | null>(null);
	const [email, setEmail] = useState("");
	const [notice, setNotice] = useState<{
		text: string;
		tone: "ok" | "error";
	} | null>(null);
	const [confirmingStop, setConfirmingStop] = useState(false);
	const [copied, setCopied] = useState(false);
	const [pickedExpiry, setPickedExpiry] = useState<LinkExpiryOption | null>(
		null,
	);

	useEffect(() => {
		if (open) return;
		setPicked(null);
		setEmail("");
		setNotice(null);
		setConfirmingStop(false);
		setCopied(false);
		setPickedExpiry(null);
	}, [open]);

	const sharing = useQuery({
		queryKey,
		queryFn: () => getVideoSharing(videoId),
		enabled: open,
	});
	const state = sharing.data;

	const saved = (text = "Saved") => {
		setNotice({ text, tone: "ok" });
		onChanged();
	};
	const failed = (text: string) => setNotice({ text, tone: "error" });
	const patch = (change: (old: SharingState) => SharingState) =>
		queryClient.setQueryData<SharingState>(queryKey, (old) =>
			old ? change(old) : old,
		);
	const refetch = () => queryClient.invalidateQueries({ queryKey });

	const setMode = useMutation({
		mutationFn: (mode: SharingMode) => setVideoSharingMode(videoId, mode),
		onSuccess: (_, mode) => {
			if (mode === "private") patch((old) => ({ ...old, people: [] }));
			saved();
			void refetch();
		},
		onError: () => failed("Could not change who can watch."),
	});

	const setExpiry = useMutation({
		mutationFn: (option: LinkExpiryOption) =>
			setVideoLinkExpiry(videoId, option),
		onSuccess: ({ linkExpiresAt }) => {
			patch((old) => ({ ...old, expiresAt: linkExpiresAt }));
			saved();
		},
		onError: () => failed("Could not change the expiry."),
	});

	const setDownload = useMutation({
		mutationFn: (allow: boolean) => setVideoAllowDownload(videoId, allow),
		onMutate: (allow) => patch((old) => ({ ...old, allowDownload: allow })),
		onSuccess: () => saved(),
		onError: () => {
			failed("Could not change downloads.");
			void refetch();
		},
	});

	const invite = useMutation({
		mutationFn: (address: string) => inviteVideoViewer(videoId, address),
		onSuccess: (result) => {
			if (!result.success) {
				failed(result.error);
				return;
			}
			setEmail("");
			if (result.alreadyAdded)
				setNotice({ text: "Already added.", tone: "ok" });
			else if (result.emailSent) saved("Invite sent");
			else
				failed("Added, but the email did not send. Copy the link and send it.");
			onChanged();
			void refetch();
		},
		onError: () => failed("Could not add that person."),
	});

	const removePerson = useMutation({
		mutationFn: (address: string) => revokeVideoViewer(videoId, address),
		onSuccess: (_, address) => {
			patch((old) => ({
				...old,
				people: old.people.filter((person) => person.email !== address),
			}));
			saved("Removed");
			void refetch();
		},
		onError: () => failed("Could not remove that person."),
	});

	const stopSharing = useMutation({
		mutationFn: () => revokeVideoAccess(videoId),
		onSuccess: () => {
			setPicked("private");
			setConfirmingStop(false);
			patch((old) => ({
				...old,
				mode: "private",
				people: [],
				expiresAt: null,
			}));
			saved("Sharing stopped");
			void refetch();
		},
		onError: () => failed("Could not stop sharing."),
	});

	const mode = picked ?? state?.mode ?? "private";
	const expiresAt = state?.expiresAt ?? null;
	const expired = expiresAt !== null && new Date(expiresAt) <= new Date();
	const people = state?.people ?? [];
	const nothingShared =
		mode === "private" && people.length === 0 && expiresAt === null;

	const submitInvite = (event: FormEvent) => {
		event.preventDefault();
		const address = email.trim();
		if (!address) return;
		invite.mutate(address);
	};

	const copy = async () => {
		await copyRichVideoLink({
			url: shareUrl,
			title: title || "Aside",
			previewImageUrl: videoPreviewImageUrl(webUrl, videoId),
		});
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};

	return (
		<Dialog.Root open={open} onOpenChange={onOpenChange}>
			<Dialog.Portal>
				<Dialog.Overlay className="fixed inset-0 z-50 bg-[#0D2A1B]/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
				<Dialog.Content
					className={clsx(
						"flex fixed z-50 flex-col bg-white text-[var(--aside-green)] outline-none",
						"inset-x-0 bottom-0 max-h-[92dvh] rounded-t-3xl data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
						"sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[34rem] sm:max-h-[min(calc(100dvh-48px),52rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:data-[state=open]:zoom-in-95 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:fade-in-0",
					)}
				>
					<div
						aria-hidden
						className="mx-auto mt-2.5 w-10 h-1 rounded-full bg-[#0D2A1B]/15 sm:hidden"
					/>
					<header className="flex gap-4 justify-between items-start px-6 pt-5 pb-4 sm:px-8 sm:pt-7">
						<div className="min-w-0">
							<Dialog.Title className="aside-display text-[28px] leading-8 sm:text-[32px] sm:leading-9">
								Share this aside
							</Dialog.Title>
							<Dialog.Description className={clsx(hintClass, "mt-1 truncate")}>
								{title}
							</Dialog.Description>
						</div>
						<Dialog.Close
							aria-label="Close"
							className={clsx(
								"flex shrink-0 justify-center items-center rounded-full size-11 -mr-2 -mt-1 hover:bg-[var(--aside-field)]",
								focusRing,
							)}
						>
							<X className="size-5" />
						</Dialog.Close>
					</header>

					<div className="relative flex-1 min-h-0 flex flex-col">
						<div className="overflow-y-auto flex-1 px-6 pt-1 pb-8 min-h-0 sm:px-8">
							<div className="flex flex-col gap-4 sm:gap-5">
								<fieldset className="flex flex-col gap-2">
									<legend className={clsx(sectionTitle, "mb-2")}>
										Who can watch
									</legend>
									{MODES.map((option) => (
										<label key={option.value} className="block cursor-pointer">
											<input
												type="radio"
												name="who-can-watch"
												value={option.value}
												checked={mode === option.value}
												disabled={!state}
												onChange={() => {
													setPicked(option.value);
													setNotice(null);
													setMode.mutate(option.value);
												}}
												className="sr-only peer"
											/>
											<div className="flex gap-3 items-start p-3.5 rounded-2xl ring-2 ring-transparent transition-colors bg-[var(--aside-field)] peer-checked:bg-[var(--aside-row-on)] peer-checked:ring-[var(--aside-green)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--aside-green)] peer-disabled:opacity-60">
												<span
													aria-hidden
													className={clsx(
														"flex mt-0.5 shrink-0 justify-center items-center rounded-full size-5",
														mode === option.value
															? "bg-[var(--aside-green)] text-[var(--aside-lime)]"
															: "bg-white ring-1 ring-[#0D2A1B]/25",
													)}
												>
													{mode === option.value && (
														<Check className="size-3.5" strokeWidth={3} />
													)}
												</span>
												<span className="flex flex-col gap-0.5">
													<span className="text-base font-semibold leading-6">
														{option.label}
													</span>
													<span className={hintClass}>{option.line}</span>
												</span>
											</div>
										</label>
									))}
								</fieldset>

								{mode === "people" && (
									<section
										aria-label="People who can watch"
										className="flex flex-col gap-2 -mt-1"
									>
										<form
											onSubmit={submitInvite}
											className="flex gap-2 items-stretch"
										>
											<div className="flex-1 min-w-0">
												<label htmlFor={emailId} className="sr-only">
													Email address to add
												</label>
												<input
													id={emailId}
													type="email"
													required
													autoComplete="off"
													placeholder="name@example.com"
													value={email}
													disabled={invite.isPending}
													onChange={(event) => setEmail(event.target.value)}
													className="px-4 w-full h-11 text-base rounded-full bg-[var(--aside-field)] placeholder:text-[var(--aside-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--aside-green)]"
												/>
											</div>
											<button
												type="submit"
												disabled={invite.isPending || !email.trim()}
												className={clsx(
													pillButton,
													"bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95",
												)}
											>
												{invite.isPending ? "Adding" : "Add"}
											</button>
										</form>
										{people.length === 0 ? (
											<p className={hintClass}>
												Nobody added yet. Each person you add gets an email with
												the link.
											</p>
										) : (
											<ul className="flex flex-col">
												{people.map((person) => (
													<li
														key={person.email}
														className="flex gap-3 items-center py-2"
													>
														<span
															aria-hidden
															className="flex shrink-0 justify-center items-center text-sm font-semibold rounded-full size-9 bg-[var(--aside-green)] text-[var(--aside-lime)]"
														>
															{person.email.charAt(0).toUpperCase()}
														</span>
														<span className="flex flex-col flex-1 min-w-0">
															<span className="text-[15px] font-semibold truncate">
																{person.email}
															</span>
															<span
																className={clsx(
																	"text-sm",
																	person.status === "opened"
																		? "font-semibold"
																		: "text-[var(--aside-muted)]",
																)}
															>
																{person.status === "opened"
																	? "Opened"
																	: "Invite sent, not opened yet"}
															</span>
														</span>
														<button
															type="button"
															aria-label={`Remove ${person.email}`}
															disabled={removePerson.isPending}
															onClick={() => removePerson.mutate(person.email)}
															className={clsx(
																pillButton,
																"h-9 px-4 bg-[var(--aside-field)] hover:bg-[var(--aside-row-on)]",
															)}
														>
															Remove
														</button>
													</li>
												))}
											</ul>
										)}
									</section>
								)}

								<fieldset className="flex flex-col gap-2">
									<legend className={clsx(sectionTitle, "mb-2")}>
										{expired ? "Extend this link" : "Link expires"}
									</legend>
									{expired && expiresAt && (
										<p className="p-3.5 text-sm leading-5 rounded-2xl aside-grain bg-[var(--aside-green)] text-[var(--aside-ink)]">
											Expired on {formatWhen(expiresAt)}. Anyone who opens the
											link sees an expired page.
										</p>
									)}
									<div className="flex flex-wrap gap-2">
										{EXPIRY_CHOICES.map((choice) => (
											<label key={choice.value} className="cursor-pointer">
												<input
													type="radio"
													name="link-expiry"
													value={choice.value}
													checked={
														expiresAt === null
															? choice.value === "never"
															: choice.value === pickedExpiry
													}
													disabled={!state}
													onChange={() => {
														setNotice(null);
														setPickedExpiry(choice.value);
														setExpiry.mutate(choice.value);
													}}
													className="sr-only peer"
												/>
												<span className="flex justify-center items-center px-5 h-11 text-sm font-semibold rounded-full transition-colors bg-[var(--aside-field)] hover:bg-[var(--aside-row-on)] peer-checked:bg-[var(--aside-green)] peer-checked:text-[var(--aside-ink)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--aside-green)] peer-disabled:opacity-60">
													{choice.label}
												</span>
											</label>
										))}
										{expiresAt !== null && pickedExpiry === null && (
											<span className="flex justify-center items-center px-5 h-11 text-sm font-semibold rounded-full bg-[var(--aside-green)] text-[var(--aside-ink)]">
												Custom, {formatShort(expiresAt)}
											</span>
										)}
									</div>
									<p className={hintClass} aria-live="polite">
										{expiresAt === null
											? "The link works until you stop sharing."
											: expired
												? "Pick a new time to turn the link back on."
												: `Expires on ${formatWhen(expiresAt)}. After that the link stops working for everyone but you.`}
									</p>
								</fieldset>

								<div className="flex gap-4 justify-between items-center">
									<div className="flex flex-col gap-0.5 min-w-0">
										<span
											id={downloadLabelId}
											className="text-base font-semibold leading-6"
										>
											Allow download
										</span>
										<span id={downloadHintId} className={hintClass}>
											{state?.allowDownload
												? "People who can watch can also save the video."
												: "Only you can save the video."}
										</span>
									</div>
									<button
										type="button"
										role="switch"
										aria-checked={state?.allowDownload ?? false}
										aria-labelledby={downloadLabelId}
										aria-describedby={downloadHintId}
										disabled={!state}
										onClick={() => {
											setNotice(null);
											setDownload.mutate(!state?.allowDownload);
										}}
										className={clsx(
											"relative shrink-0 w-14 h-8 rounded-full transition-colors disabled:opacity-60",
											state?.allowDownload
												? "bg-[var(--aside-lime)] ring-2 ring-[var(--aside-green)]"
												: "bg-white ring-2 ring-[var(--aside-green)]",
											focusRing,
										)}
									>
										<span
											aria-hidden
											className={clsx(
												"absolute top-1 left-1 rounded-full transition-transform size-6",
												state?.allowDownload
													? "translate-x-6 bg-[var(--aside-green)]"
													: "bg-[var(--aside-green)]",
											)}
										/>
									</button>
								</div>
							</div>
						</div>

						<div
							aria-hidden
							className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white to-transparent pointer-events-none"
						/>
					</div>

					<footer className="flex flex-col gap-2 px-6 pt-3 pb-4 border-t shrink-0 border-[#0D2A1B]/10 sm:px-8 sm:pb-5">
						<div className="flex gap-2 items-center">
							<label htmlFor={linkId} className="sr-only">
								Link to this aside
							</label>
							<input
								id={linkId}
								readOnly
								value={shortUrl(shareUrl)}
								title={shareUrl}
								onFocus={(event) => event.currentTarget.select()}
								className="flex-1 px-4 min-w-0 h-11 text-sm text-ellipsis whitespace-nowrap overflow-hidden rounded-full bg-[var(--aside-field)] text-[#43524a] focus:outline-none focus:ring-2 focus:ring-[var(--aside-green)]"
							/>
							<button
								type="button"
								onClick={copy}
								className={clsx(
									pillButton,
									"bg-[var(--aside-green)] text-[var(--aside-ink)] hover:brightness-125",
								)}
							>
								{copied ? (
									<Check className="size-4" />
								) : (
									<Copy className="size-4" />
								)}
								{copied ? "Copied" : "Copy link"}
							</button>
							{mode !== "private" && !nothingShared && !confirmingStop && (
								<button
									type="button"
									disabled={!state}
									onClick={() => setConfirmingStop(true)}
									className={clsx(
										"hidden items-center px-3 h-11 text-sm font-semibold whitespace-nowrap rounded-full text-[#9A2B1B] hover:bg-[#9A2B1B]/10 disabled:opacity-50 sm:inline-flex",
										focusRing,
									)}
								>
									Stop sharing
								</button>
							)}
						</div>
						<output
							aria-live="polite"
							className={clsx(
								"text-sm leading-5",
								notice ? "block" : "hidden",
								notice?.tone === "error"
									? "text-[#9A2B1B]"
									: "text-[var(--aside-muted)]",
							)}
						>
							{notice?.text ?? ""}
						</output>
						{confirmingStop ? (
							<div className="flex flex-col gap-3 p-4 rounded-2xl bg-[var(--aside-field)]">
								<p className="text-sm leading-5">
									Stop sharing? This goes back to private, removes everyone you
									added, and the link stops working for them.
								</p>
								<div className="flex flex-wrap gap-2">
									<button
										type="button"
										disabled={stopSharing.isPending}
										onClick={() => stopSharing.mutate()}
										className={clsx(
											pillButton,
											"bg-[#9A2B1B] text-white hover:brightness-110",
										)}
									>
										{stopSharing.isPending ? "Stopping" : "Stop sharing"}
									</button>
									<button
										type="button"
										onClick={() => setConfirmingStop(false)}
										className={clsx(
											pillButton,
											"bg-white hover:bg-[var(--aside-row-on)]",
										)}
									>
										Keep sharing
									</button>
								</div>
							</div>
						) : (
							mode !== "private" &&
							!nothingShared && (
								<div className="sm:hidden">
									<button
										type="button"
										disabled={!state}
										onClick={() => setConfirmingStop(true)}
										className={clsx(
											"inline-flex items-center px-2 -mx-2 h-11 text-sm font-semibold rounded-full text-[#9A2B1B] hover:bg-[#9A2B1B]/10 disabled:opacity-50",
											focusRing,
										)}
									>
										Stop sharing
									</button>
								</div>
							)
						)}
					</footer>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
