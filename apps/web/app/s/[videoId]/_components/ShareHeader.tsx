"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
	Check,
	Copy,
	Download,
	Link2,
	Lock,
	MoreHorizontal,
	Share2,
	Trash2,
	Users,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { editTitle } from "@/actions/videos/edit-title";
import type { VideoStatusResult } from "@/actions/videos/get-status";
import { useCurrentUser } from "@/app/Layout/AuthContext";
import { SignedImageUrl } from "@/components/SignedImageUrl";
import { formatDuration } from "@/lib/format-duration";
import { type SharingSummary, sharingPillLabel } from "@/lib/sharing-state";
import {
	copyRichVideoLink,
	videoPreviewImageUrl,
} from "@/lib/video-share-clipboard";
import { videoShareUrl } from "@/lib/video-share-url";
import { usePublicEnv } from "@/utils/public-env";
import type { VideoData } from "../types";
import { RelativeTime } from "./RelativeTime";
import { useVideoDownload } from "./use-video-download";
import { fromNow } from "./utils/from-now";

const ShareSheet = dynamic(
	() => import("./ShareSheet").then((m) => m.ShareSheet),
	{ ssr: false },
);

const focusRing =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-green)]";
const buttonBase = clsx(
	"inline-flex gap-2 justify-center items-center px-5 h-11 text-sm font-semibold rounded-full transition-colors disabled:opacity-60",
	focusRing,
);
const primaryButton = clsx(
	buttonBase,
	"bg-[var(--aside-green)] text-[var(--aside-ink)] hover:brightness-125",
);
const quietButton = clsx(
	buttonBase,
	"bg-[var(--aside-field)] text-[var(--aside-green)] hover:bg-[var(--aside-row-on)]",
);

const TITLE_TEXT_CLASS =
	"aside-display !font-bold text-[44px] leading-[48px] text-[var(--aside-green)]";

const menuItemClass =
	"flex gap-3 items-center px-4 h-11 text-sm font-semibold rounded-xl cursor-pointer outline-none data-[highlighted]:bg-[var(--aside-field)]";

const pillIcon = {
	private: Lock,
	link: Link2,
	people: Users,
} as const;

export const ShareHeader = ({
	data,
	canDownload = false,
	sharing = null,
}: {
	data: VideoData;
	canDownload?: boolean;
	sharing?: SharingSummary | null;
}) => {
	const user = useCurrentUser();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { webUrl } = usePublicEnv();
	const { download, isDownloading } = useVideoDownload(data.id);
	const { data: videoStatus } = useQuery<VideoStatusResult>({
		queryKey: ["videoStatus", data.id],
		queryFn: skipToken,
	});
	const isOwner = Boolean(user && user.id === data.owner.id);

	const [isEditing, setIsEditing] = useState(false);
	const [displayTitle, setDisplayTitle] = useState(data.name);
	const [editValue, setEditValue] = useState(data.name);
	const [sharingOpen, setSharingOpen] = useState(false);
	const [sharingMounted, setSharingMounted] = useState(false);
	const [linkCopied, setLinkCopied] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const titleInputRef = useRef<HTMLInputElement>(null);
	const pendingTitleRef = useRef<string | null>(null);
	const cancelEditRef = useRef(false);

	const resolvedTitle = videoStatus?.name ?? data.name;

	useEffect(() => {
		if (isEditing) return;
		if (pendingTitleRef.current !== null) {
			if (resolvedTitle !== pendingTitleRef.current) return;
			pendingTitleRef.current = null;
		}
		setDisplayTitle(resolvedTitle);
	}, [resolvedTitle, isEditing]);

	useEffect(() => {
		if (isEditing) {
			titleInputRef.current?.focus();
			titleInputRef.current?.select();
		}
	}, [isEditing]);

	const setTitleEverywhere = (name: string) => {
		setDisplayTitle(name);
		queryClient.setQueryData<VideoStatusResult>(
			["videoStatus", data.id],
			(old) => (old ? { ...old, name } : old),
		);
	};

	const commitTitle = async () => {
		setIsEditing(false);
		const next = editValue.trim();
		if (next === "" || next === displayTitle) return;
		const previous = displayTitle;
		pendingTitleRef.current = next;
		setTitleEverywhere(next);
		try {
			await editTitle(data.id, next);
			router.refresh();
		} catch (error) {
			pendingTitleRef.current = null;
			setTitleEverywhere(previous);
			toast.error(
				error instanceof Error ? error.message : "Could not update the title.",
			);
		}
	};

	const shareUrl = videoShareUrl(webUrl, data.id);

	const copyLink = async () => {
		await copyRichVideoLink({
			url: shareUrl,
			title: displayTitle || "Aside",
			previewImageUrl: videoPreviewImageUrl(webUrl, data.id),
		});
		setLinkCopied(true);
		setTimeout(() => setLinkCopied(false), 2000);
	};

	const openSharing = () => {
		setSharingMounted(true);
		setSharingOpen(true);
	};

	const deleteVideo = async () => {
		setDeleting(true);
		try {
			const response = await fetch(
				`/api/video/delete?videoId=${encodeURIComponent(data.id)}`,
				{ method: "DELETE" },
			);
			if (!response.ok) throw new Error("Delete failed");
			router.push("/dashboard/caps");
			router.refresh();
		} catch {
			setDeleting(false);
			toast.error("Could not delete this video. Try again.");
		}
	};

	const ownerName = data.owner.name ?? "Someone";
	const length = formatDuration(data.duration);
	const PillIcon = sharing ? pillIcon[sharing.mode] : Lock;
	const pillLabel = sharing ? sharingPillLabel(sharing, Date.now()) : "";
	const pillExpired = pillLabel === "Link expired";

	return (
		<>
			{sharingMounted && isOwner && (
				<ShareSheet
					videoId={data.id}
					title={displayTitle}
					open={sharingOpen}
					onOpenChange={setSharingOpen}
					onChanged={() => router.refresh()}
				/>
			)}
			<div className="flex flex-col gap-4 px-4 pb-6 sm:gap-5 sm:px-12 sm:pb-8">
				{isOwner && pillExpired && (
					<div className="flex flex-col gap-3 justify-between items-start p-4 rounded-2xl sm:flex-row sm:items-center sm:px-6 bg-[var(--aside-green)] text-[var(--aside-ink)] aside-grain">
						<p className="text-sm leading-6 text-[var(--aside-ink)]">
							<span className="font-semibold">Link expired.</span> Nobody but
							you can open this aside until you renew it.
						</p>
						<button
							type="button"
							onClick={openSharing}
							className="aside-pill inline-flex justify-center items-center px-5 h-11 text-sm font-semibold rounded-full bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-lime)]"
						>
							Renew
						</button>
					</div>
				)}
				<div className="flex flex-col gap-4 lg:flex-row lg:gap-8 lg:justify-between lg:items-end">
					<div className="flex-1 min-w-0">
						{isEditing ? (
							<input
								ref={titleInputRef}
								value={editValue}
								maxLength={255}
								spellCheck={false}
								autoComplete="off"
								aria-label="Title"
								onChange={(event) => setEditValue(event.target.value)}
								onBlur={() => {
									if (cancelEditRef.current) {
										cancelEditRef.current = false;
										setEditValue(displayTitle);
										setIsEditing(false);
										return;
									}
									void commitTitle();
								}}
								onKeyDown={(event) => {
									if (event.key === "Enter" || event.key === "Escape") {
										event.preventDefault();
										cancelEditRef.current = event.key === "Escape";
										titleInputRef.current?.blur();
									}
								}}
								className={clsx(
									TITLE_TEXT_CLASS,
									"px-3 -mx-3 w-full min-w-0 rounded-2xl bg-[var(--aside-field)] outline-none ring-2 ring-[var(--aside-green)]",
								)}
							/>
						) : (
							<h1 className={clsx(TITLE_TEXT_CLASS, "min-w-0")}>
								{isOwner ? (
									<button
										type="button"
										title="Rename"
										className={clsx(
											"block px-3 -mx-3 w-full text-left rounded-2xl cursor-text leading-[inherit] transition-colors hover:bg-[var(--aside-field)]",
											focusRing,
										)}
										onClick={() => {
											setEditValue(displayTitle);
											setIsEditing(true);
										}}
									>
										{displayTitle}
									</button>
								) : (
									displayTitle
								)}
							</h1>
						)}
						<div className="flex flex-wrap gap-x-3 gap-y-2 items-center mt-3 min-h-9 min-w-0 text-[15px] text-[#0D2A1B]/85">
							<SignedImageUrl
								name={ownerName}
								image={data.owner.image}
								className="size-7 shrink-0"
								letterClass="text-xs"
							/>
							<p className="truncate">
								<span className="font-semibold text-[var(--aside-green)]">
									{ownerName}
								</span>
								{" · "}
								<RelativeTime date={data.createdAt} format={fromNow} />
								{data.hasActiveUpload && (
									<>
										{" · "}
										<span className="font-semibold">Saving</span>
									</>
								)}
								{length && (
									<>
										{" · "}
										<span className="tabular-nums">{length}</span>
									</>
								)}
							</p>
							{isOwner && sharing && (
								<button
									type="button"
									onClick={openSharing}
									aria-label={`Who can watch: ${pillLabel}. Open sharing`}
									className={clsx(
										"inline-flex gap-2 items-center px-4 h-9 text-sm font-semibold rounded-full bg-[var(--aside-field)] text-[var(--aside-green)] hover:bg-[var(--aside-row-on)]",
										focusRing,
									)}
								>
									<PillIcon className="size-4" />
									{pillLabel}
								</button>
							)}
						</div>
					</div>
					<div className="flex flex-wrap gap-2 items-center shrink-0">
						{isOwner && (
							<button
								type="button"
								className={primaryButton}
								onClick={openSharing}
							>
								<Share2 className="size-4" />
								Share
							</button>
						)}
						<button type="button" className={quietButton} onClick={copyLink}>
							{linkCopied ? (
								<Check className="size-4" />
							) : (
								<Copy className="size-4" />
							)}
							{linkCopied ? "Copied" : "Copy link"}
						</button>
						{!isOwner && canDownload && (
							<button
								type="button"
								disabled={isDownloading}
								className={quietButton}
								onClick={() => download("current")}
							>
								<Download className="size-4" />
								Download
							</button>
						)}
						{isOwner && (
							<DropdownMenu.Root>
								<DropdownMenu.Trigger
									aria-label="More actions"
									className={clsx(
										"inline-flex justify-center items-center rounded-full transition-colors size-11 bg-[var(--aside-field)] text-[var(--aside-green)] hover:bg-[var(--aside-row-on)] data-[state=open]:bg-[var(--aside-row-on)]",
										focusRing,
									)}
								>
									<MoreHorizontal className="size-5" />
								</DropdownMenu.Trigger>
								<DropdownMenu.Portal>
									<DropdownMenu.Content
										align="end"
										sideOffset={8}
										className="z-50 p-2 w-56 bg-white rounded-2xl shadow-[0_24px_60px_-20px_rgba(13,42,27,0.35)] ring-1 ring-[#0D2A1B]/10 text-[var(--aside-green)]"
									>
										<DropdownMenu.Item
											disabled={isDownloading}
											onSelect={() => download("current")}
											className={menuItemClass}
										>
											<Download className="size-4" />
											Download
										</DropdownMenu.Item>
										<DropdownMenu.Item
											onSelect={() => setDeleteOpen(true)}
											className={clsx(menuItemClass, "text-[#9A2B1F]")}
										>
											<Trash2 className="size-4" />
											Delete video
										</DropdownMenu.Item>
									</DropdownMenu.Content>
								</DropdownMenu.Portal>
							</DropdownMenu.Root>
						)}
					</div>
				</div>
			</div>
			<Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
				<Dialog.Portal>
					<Dialog.Overlay className="fixed inset-0 z-50 bg-[#0D2A1B]/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
					<Dialog.Content className="fixed z-50 p-6 bg-white rounded-t-3xl outline-none inset-x-0 bottom-0 text-[var(--aside-green)] data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[28rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:p-8">
						<Dialog.Title className="aside-display text-[28px] leading-8">
							Delete this video?
						</Dialog.Title>
						<Dialog.Description className="mt-2 text-base leading-6 text-[var(--aside-muted)]">
							“{displayTitle}” and its transcript are deleted for good. Anyone
							with the link will see that it is gone.
						</Dialog.Description>
						<div className="flex flex-col-reverse gap-2 mt-6 sm:flex-row sm:justify-end">
							<Dialog.Close className={quietButton}>Keep it</Dialog.Close>
							<button
								type="button"
								disabled={deleting}
								onClick={deleteVideo}
								className={clsx(
									buttonBase,
									"bg-[#9A2B1F] text-white hover:brightness-110",
								)}
							>
								{deleting ? "Deleting" : "Delete video"}
							</button>
						</div>
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>
		</>
	);
};
