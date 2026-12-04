"use client";

import type { Folder, Video } from "@cap/web-domain";
import { useStore } from "@tanstack/react-store";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AsideDialog } from "@/components/AsideDialog";
import { CoffeeLink } from "@/components/CoffeeLink";
import { FakeRecording } from "@/components/FakeRecording";
import { PORTRAITS, RotatingPortraits } from "@/components/RotatingPortraits";
import { SourceNotice } from "@/components/SourceNotice";
import {
	type ImageLoadingStatus,
	type SeededThumbnails,
	SeededThumbnailsProvider,
	VideoThumbnail,
} from "@/components/VideoThumbnail";
import {
	type Audience,
	groupLabel,
	initials,
	type LibraryEntryFacts,
	rowDate,
	rowStatus,
} from "@/lib/aside-library";
import { useEffectMutation, useRpcClient } from "@/lib/EffectRuntime";
import { formatDuration } from "@/lib/format-duration";
import { videoShareUrl } from "@/lib/video-share-url";
import { usePublicEnv } from "@/utils/public-env";
import { useDashboardContext } from "../Contexts";
import { NewFolderDialog } from "./components/NewFolderDialog";
import { useUploadingContext } from "./UploadingContext";
import { uploadVideoFile } from "./upload-video-file";

export type LibraryVideo = {
	id: Video.VideoId;
	name: string;
	createdAt: string;
	duration: number | null;
	isScreenshot: boolean;
	hasActiveUpload: boolean;
	isPublic: boolean;
	expiresAt: string | null;
	comments: number;
	recipients: string[];
	sentAt: string | null;
	teamName: string | null;
	openedBy: string[];
	anonymousOpens: number;
	firstOpenedAt: string | null;
};

type FolderSummary = { id: Folder.FolderId; name: string; count: number };

export type VideoCap = { used: number; limit: number };

const facts = (video: LibraryVideo): LibraryEntryFacts => {
	let audience: Audience;
	if (video.isPublic) audience = { kind: "link" };
	else if (video.recipients.length > 0)
		audience = {
			kind: "people",
			names: video.recipients,
			sentAt: new Date(video.sentAt ?? video.createdAt),
		};
	else if (video.teamName) audience = { kind: "team", name: video.teamName };
	else audience = { kind: "private" };
	return {
		createdAt: new Date(video.createdAt),
		audience,
		opens: {
			names: video.openedBy,
			anonymous: video.anonymousOpens,
			firstAt: video.firstOpenedAt ? new Date(video.firstOpenedAt) : null,
		},
		expiresAt: video.expiresAt ? new Date(video.expiresAt) : null,
		comments: video.comments,
	};
};

// Relative dates ("2 hours ago") stay current while the page is open.
const useNow = () => {
	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const timer = setInterval(() => setNow(new Date()), 60 * 1000);
		return () => clearInterval(timer);
	}, []);
	return now;
};

const HERO_HEADLINE = "Record your next aside.";
const HERO_LINE =
	"Record your screen and face, or upload a video, then send one link.";

const ICON = (name: string) => `/aside/icons/${name}.svg`;

// Shared by the row and folder delete buttons: quiet until hovered, red on intent.
const trashButton =
	"flex z-10 justify-center items-center rounded-full transition-colors shrink-0 text-[var(--aside-ink-soft)] hover:text-[#9A2B1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]";

const dangerButton =
	"px-7 h-12 text-sm font-bold rounded-full transition-[filter] bg-[#9A2B1F] text-white hover:brightness-110 disabled:opacity-60 disabled:cursor-progress focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A2B1F] focus-visible:ring-offset-2";

const quietButton =
	"px-5 h-12 text-sm font-semibold rounded-full transition-colors hover:bg-[var(--aside-field)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]";

export function AsideLibrary({
	videos: allVideos,
	totalCount,
	folders,
	activeFolderId,
	query,
	thumbnails,
	videoCap,
}: {
	videos: LibraryVideo[];
	latest: LibraryVideo | null;
	totalCount: number;
	videoCap: VideoCap;
	folders: FolderSummary[];
	activeFolderId: Folder.FolderId | null;
	query: string;
	thumbnails?: SeededThumbnails;
}) {
	const now = useNow();
	const router = useRouter();
	const [newFolderOpen, setNewFolderOpen] = useState(false);
	const [capOpen, setCapOpen] = useState(false);
	const capFull = videoCap.used >= videoCap.limit;
	// Rows deleted here are hidden at once; the refresh brings the counts along.
	const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
	const videos = useMemo(
		() => allVideos.filter((video) => !removed.has(video.id)),
		[allVideos, removed],
	);
	const onRemoved = (id: Video.VideoId) => {
		setRemoved((prev) => new Set(prev).add(id));
		router.refresh();
	};

	const groups = useMemo(() => {
		const out: { label: string; videos: LibraryVideo[] }[] = [];
		for (const video of videos) {
			const label = groupLabel(new Date(video.createdAt), now);
			const last = out[out.length - 1];
			if (last && last.label === label) last.videos.push(video);
			else out.push({ label, videos: [video] });
		}
		return out;
	}, [videos, now]);

	const folderHref = (id: Folder.FolderId | null, keepQuery = true) => {
		const params = new URLSearchParams();
		if (id) params.set("folder", id);
		if (query && keepQuery) params.set("q", query);
		const qs = params.toString();
		return `/dashboard/caps${qs ? `?${qs}` : ""}`;
	};

	return (
		<SeededThumbnailsProvider value={thumbnails}>
			<div className="flex flex-col flex-1 w-full">
				{!query && (
					<div className="px-4 sm:px-12">
						<Hero
							activeFolderId={activeFolderId}
							capFull={capFull}
							onCapReached={() => setCapOpen(true)}
						/>
					</div>
				)}
				{/* biome-ignore lint/correctness/useUniqueElementIds: one library per page, the cap prompt scrolls here */}
				<section
					id="library"
					className={clsx(
						"flex flex-col gap-8 scroll-mt-6 px-4 pb-16 sm:px-12 lg:flex-row lg:gap-14 lg:pb-20",
						query ? "pt-4 lg:pt-8" : "pt-12 lg:pt-20",
					)}
				>
					<div className="flex flex-col gap-4 shrink-0 lg:gap-6 lg:w-[208px]">
						<h2 className="aside-library-display text-[44px] leading-[48px] tracking-[-0.03em]">
							Library
						</h2>
						<VideoCapMeter cap={videoCap} />
						<nav
							aria-label="Folders"
							className="flex overflow-x-auto gap-1 -mx-4 px-4 pb-1 lg:flex-col lg:overflow-visible lg:mx-0 lg:px-0 lg:pb-0"
						>
							<FolderLink
								href={folderHref(null)}
								name="All asides"
								count={totalCount}
								active={!activeFolderId}
							/>
							{folders.map((folder) => (
								<FolderLink
									key={folder.id}
									href={folderHref(folder.id)}
									name={folder.name}
									count={folder.count}
									active={activeFolderId === folder.id}
									folderId={folder.id}
									allHref={folderHref(null)}
								/>
							))}
							<button
								type="button"
								onClick={() => setNewFolderOpen(true)}
								className="flex gap-2 items-center pl-3 pr-3 min-h-11 text-sm font-medium leading-5 whitespace-nowrap rounded-lg transition-colors shrink-0 text-[var(--aside-ink-soft)] hover:text-[var(--aside-green)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
							>
								{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
								<img src={ICON("plus")} alt="" width={16} height={16} />
								New folder
							</button>
						</nav>
						<NewFolderDialog
							open={newFolderOpen}
							onOpenChange={setNewFolderOpen}
						/>
						<CoffeeLink variant="card" className="hidden mt-6 lg:flex" />
					</div>
					<div className="flex flex-col flex-1 gap-10 min-w-0">
						{query && (
							<div className="flex flex-wrap gap-x-4 gap-y-1 items-center pl-3">
								<p className="text-sm leading-5 text-[var(--aside-ink-soft)]">
									{videos.length === 0
										? `No titles match “${query}”.`
										: `${videos.length} ${videos.length === 1 ? "title matches" : "titles match"} “${query}”.`}
								</p>
								<Link
									href={folderHref(activeFolderId, false)}
									className="inline-flex items-center px-4 h-11 text-sm font-semibold leading-5 rounded-full transition-colors bg-white hover:bg-[var(--aside-row-on)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
								>
									Clear search
								</Link>
							</div>
						)}
						{groups.map((group) => (
							<div key={group.label} className="flex flex-col gap-3">
								<p className="pl-3 text-sm font-semibold leading-5 text-[var(--aside-ink-soft)]">
									{group.label}
								</p>
								<div className="flex flex-col p-2 bg-white rounded-2xl">
									{group.videos.map((video) => (
										<Row
											key={video.id}
											video={video}
											now={now}
											onRemoved={onRemoved}
										/>
									))}
								</div>
							</div>
						))}
						{videos.length === 0 && !query && (
							<div className="flex flex-col gap-2 px-6 py-10 bg-white rounded-2xl sm:px-8 sm:py-14">
								<p className="aside-library-display text-2xl leading-8 tracking-[-0.02em]">
									{activeFolderId ? "This folder is empty." : "No asides yet."}
								</p>
								<p className="text-base leading-6 text-[var(--aside-ink-soft)]">
									{activeFolderId
										? "Move an aside here from its page, or upload a video while this folder is open."
										: "Your first one will land here, ready to send."}
								</p>
							</div>
						)}
					</div>
				</section>
				<footer className="flex flex-col gap-8 px-4 pb-10 mt-auto sm:px-12">
					<CoffeeLink variant="card" className="max-w-sm lg:hidden" />
					<SourceNotice className="text-[var(--aside-muted)]" />
				</footer>
				<VideoCapDialog
					open={capOpen}
					onOpenChange={setCapOpen}
					cap={videoCap}
				/>
			</div>
		</SeededThumbnailsProvider>
	);
}

function VideoCapMeter({ cap }: { cap: VideoCap }) {
	const full = cap.used >= cap.limit;
	return (
		<div className="flex flex-col gap-2 w-full max-w-[208px]">
			<div aria-hidden className="flex gap-1">
				{Array.from({ length: cap.limit }, (_, index) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: fixed-length meter
						key={index}
						className={clsx(
							"flex-1 h-1.5 rounded-full",
							index < cap.used
								? full
									? "bg-[#9A2B1F]"
									: "bg-[var(--aside-green)]"
								: "bg-[#dfe5d7]",
						)}
					/>
				))}
			</div>
			<p className="text-sm leading-5 tabular-nums text-[var(--aside-ink-soft)]">
				{full
					? `${cap.used} of ${cap.limit}. Delete one to record again.`
					: `${cap.used} of ${cap.limit} asides`}
			</p>
		</div>
	);
}

function VideoCapDialog({
	open,
	onOpenChange,
	cap,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	cap: VideoCap;
}) {
	return (
		<AsideDialog
			open={open}
			onOpenChange={onOpenChange}
			title="Your library is full"
		>
			<div className="flex flex-col gap-6">
				<p className="text-base leading-6 text-[var(--aside-ink-soft)]">
					Aside keeps {cap.limit} asides per person, which is how it stays free.
					Delete one you no longer need and you can record again.
				</p>
				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<button
						type="button"
						className={quietButton}
						onClick={() => onOpenChange(false)}
					>
						Not now
					</button>
					<button
						type="button"
						className="aside-pill px-7 h-12 text-sm font-bold rounded-full transition-[filter] bg-[var(--aside-green)] text-[var(--aside-ink)] hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2"
						onClick={() => {
							onOpenChange(false);
							document
								.getElementById("library")
								?.scrollIntoView({ behavior: "smooth", block: "start" });
						}}
					>
						Pick one to delete
					</button>
				</div>
			</div>
		</AsideDialog>
	);
}

function Hero({
	activeFolderId,
	capFull,
	onCapReached,
}: {
	activeFolderId: Folder.FolderId | null;
	capFull: boolean;
	onCapReached: () => void;
}) {
	return (
		<section className="flex overflow-hidden flex-col-reverse gap-14 p-6 rounded-3xl aside-grain bg-[var(--aside-green)] text-[var(--aside-ink)] sm:p-12 sm:gap-16 lg:flex-row lg:gap-12">
			<div className="flex flex-col flex-1 gap-8 justify-between min-w-0">
				<div className="flex flex-col gap-3 items-start sm:gap-4">
					<h1 className="aside-library-display text-[40px] leading-[42px] tracking-[-0.03em] text-balance sm:text-[64px] sm:leading-[64px]">
						{HERO_HEADLINE}
					</h1>
					<p className="max-w-[34rem] text-lg font-semibold leading-7 text-[var(--aside-lime)] text-balance sm:text-xl">
						{HERO_LINE}
					</p>
				</div>
				<HeroActions
					activeFolderId={activeFolderId}
					capFull={capFull}
					onCapReached={onCapReached}
				/>
			</div>
			<div className="relative shrink-0 self-start w-full lg:w-[480px]">
				{/* A made-up recording loops here, never a real thumbnail. */}
				<div className="overflow-hidden w-full rounded-2xl aspect-video bg-[#1c3d2b] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.5)]">
					<FakeRecording />
				</div>
				{/* Stock portraits only: until they are added the bubble is hidden. */}
				{PORTRAITS.length > 0 && (
					<div
						aria-hidden
						className="aside-face left-4 bottom-0 size-[72px] translate-y-1/2 shadow-[0_0_0_4px_var(--aside-green)] lg:left-[-60px] lg:top-[128px] lg:bottom-auto lg:size-[120px] lg:translate-y-0"
					>
						<RotatingPortraits fallback={null} />
					</div>
				)}
			</div>
		</section>
	);
}

function HeroActions({
	activeFolderId,
	capFull,
	onCapReached,
}: {
	activeFolderId: Folder.FolderId | null;
	capFull: boolean;
	onCapReached: () => void;
}) {
	const { activeOrganization } = useDashboardContext();
	const { uploadingStore, setUploadStatus } = useUploadingContext();
	const router = useRouter();
	const inputRef = useRef<HTMLInputElement>(null);
	const uploadStatus = useStore(uploadingStore, (s) => s.uploadStatus);
	const uploadProgress =
		uploadStatus && "progress" in uploadStatus
			? Math.round(uploadStatus.progress)
			: null;

	const pickFile = () => {
		if (capFull) onCapReached();
		else inputRef.current?.click();
	};

	const onFile = async (file: File) => {
		if (!activeOrganization) return;
		const ok = await uploadVideoFile({
			file,
			folderId: activeFolderId ?? undefined,
			orgId: activeOrganization.organization.id,
			setUploadStatus,
			onCapReached,
		});
		if (ok) router.refresh();
	};

	return (
		<div className="flex flex-wrap gap-2 items-center">
			<Link
				href="/dashboard/caps/record"
				onClick={(event) => {
					if (!capFull) return;
					event.preventDefault();
					onCapReached();
				}}
				className="aside-pill flex gap-3 items-center pr-7 pl-6 h-14 text-base font-bold leading-6 rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-lime)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--aside-green)]"
			>
				{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
				<img src={ICON("record-dot")} alt="" width={16} height={16} />
				Record
			</Link>
			<button
				type="button"
				onClick={pickFile}
				disabled={Boolean(uploadStatus)}
				className="aside-pill flex gap-2 items-center px-6 h-14 text-base font-semibold leading-6 rounded-full transition-colors bg-[#1c3d2b] text-[var(--aside-ink)] hover:bg-[#244a35] disabled:cursor-progress focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-ink)]"
			>
				{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
				<img src={ICON("upload")} alt="" width={16} height={16} />
				{uploadStatus
					? uploadProgress !== null
						? `Uploading ${uploadProgress}%`
						: "Uploading"
					: "Upload a video"}
			</button>
			<input
				ref={inputRef}
				type="file"
				accept="video/*,.mov,.mp4,.m4v,.webm,.mkv,.avi"
				className="hidden"
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = "";
					if (file) void onFile(file);
				}}
			/>
		</div>
	);
}

function FolderLink({
	href,
	name,
	count,
	active,
	folderId,
	allHref,
}: {
	href: string;
	name: string;
	count: number;
	active: boolean;
	folderId?: Folder.FolderId;
	allHref?: string;
}) {
	const [confirmOpen, setConfirmOpen] = useState(false);
	const router = useRouter();
	const rpc = useRpcClient();
	const deleteFolder = useEffectMutation({
		mutationFn: (id: Folder.FolderId) => rpc.FolderDelete(id),
		onSuccess: () => {
			setConfirmOpen(false);
			toast.success("Folder deleted");
			if (active && allHref) router.push(allHref);
			router.refresh();
		},
		onError: () => toast.error("Could not delete the folder. Try again."),
	});
	const link = (
		<Link
			href={href}
			aria-current={active ? "page" : undefined}
			className={clsx(
				"flex gap-4 justify-between items-center px-3 min-h-11 leading-5 whitespace-nowrap rounded-lg transition-colors shrink-0 lg:w-full",
				active
					? "bg-[#e6ebdf] font-semibold"
					: "hover:bg-[#e6ebdf]/60 font-normal group-hover/folder:bg-[#e6ebdf]/60",
				folderId && "[@media(hover:none)]:pr-11",
			)}
		>
			<span className="text-sm truncate">{name}</span>
			<span
				className={clsx(
					"text-sm font-normal text-[var(--aside-ink-soft)] tabular-nums",
					folderId &&
						"transition-opacity [@media(hover:hover)]:group-hover/folder:opacity-0 [@media(hover:hover)]:group-focus-within/folder:opacity-0",
				)}
			>
				{count}
			</span>
		</Link>
	);
	if (!folderId) return link;
	return (
		<div className="relative shrink-0 group/folder lg:w-full">
			{link}
			<button
				type="button"
				aria-label={`Delete folder ${name}`}
				onClick={() => setConfirmOpen(true)}
				className={clsx(
					trashButton,
					"absolute right-0 top-1/2 -translate-y-1/2 size-11 opacity-0 group-hover/folder:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100",
				)}
			>
				<Trash2 aria-hidden className="size-4" />
			</button>
			<AsideDialog
				open={confirmOpen}
				onOpenChange={(open) => !deleteFolder.isPending && setConfirmOpen(open)}
				title={`Delete folder ${name}?`}
			>
				<div className="flex flex-col gap-6">
					<p className="text-base leading-6 text-[var(--aside-ink-soft)]">
						{count > 0
							? "The asides in it stay in All asides. Only the folder goes, and this can’t be undone."
							: "The folder is empty. This can’t be undone."}
					</p>
					<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<button
							type="button"
							className={quietButton}
							onClick={() => setConfirmOpen(false)}
						>
							Keep it
						</button>
						<button
							type="button"
							disabled={deleteFolder.isPending}
							onClick={() => deleteFolder.mutate(folderId)}
							className={dangerButton}
						>
							{deleteFolder.isPending ? "Deleting" : "Delete folder"}
						</button>
					</div>
				</div>
			</AsideDialog>
		</div>
	);
}

function DeleteVideo({
	video,
	onDeleted,
}: {
	video: LibraryVideo;
	onDeleted: () => void;
}) {
	const [open, setOpen] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const remove = async () => {
		setDeleting(true);
		try {
			// Same endpoint the video page's Delete uses.
			const response = await fetch(
				`/api/video/delete?videoId=${encodeURIComponent(video.id)}`,
				{ method: "DELETE" },
			);
			if (!response.ok) throw new Error("Delete failed");
			setOpen(false);
			toast.success("Aside deleted");
			onDeleted();
		} catch {
			setDeleting(false);
			toast.error("Could not delete this aside. Try again.");
		}
	};
	return (
		<>
			<button
				type="button"
				aria-label={`Delete ${video.name}`}
				title="Delete"
				onClick={() => setOpen(true)}
				className={clsx(
					trashButton,
					"relative size-11 border border-[rgba(13,42,27,0.16)] hover:bg-[var(--aside-page)] hover:border-[#9A2B1F]",
				)}
			>
				<Trash2 aria-hidden className="size-4" />
			</button>
			<AsideDialog
				open={open}
				onOpenChange={(next) => !deleting && setOpen(next)}
				title="Delete this aside?"
			>
				<div className="flex flex-col gap-6">
					<p className="text-base leading-6 text-[var(--aside-ink-soft)]">
						“{video.name}” and its transcript are deleted for good. Anyone with
						the link will see that it is gone. This can’t be undone.
					</p>
					<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<button
							type="button"
							className={quietButton}
							onClick={() => setOpen(false)}
						>
							Keep it
						</button>
						<button
							type="button"
							disabled={deleting}
							onClick={remove}
							className={dangerButton}
						>
							{deleting ? "Deleting" : "Delete aside"}
						</button>
					</div>
				</div>
			</AsideDialog>
		</>
	);
}

function Thumb({
	video,
	large,
	onStatus,
}: {
	video: LibraryVideo;
	large?: boolean;
	onStatus?: (status: ImageLoadingStatus) => void;
}) {
	const [status, setStatusState] = useState<ImageLoadingStatus>("loading");
	const setStatus = (next: ImageLoadingStatus) => {
		setStatusState(next);
		onStatus?.(next);
	};
	return (
		<VideoThumbnail
			videoId={video.id}
			alt=""
			containerClass="!absolute inset-0 !rounded-none !border-0 !bg-[#1c3d2b] !h-full"
			imageClass="!rounded-none"
			imageStatus={status}
			setImageStatus={setStatus}
			hasActiveUpload={video.hasActiveUpload}
			showPreview={false}
			large={large}
		/>
	);
}

function Duration({
	seconds,
	large = false,
}: {
	seconds: number | null;
	large?: boolean;
}) {
	const text = formatDuration(seconds);
	if (!text) return null;
	return (
		<span
			className={clsx(
				"absolute z-20 font-semibold tabular-nums bg-[var(--aside-green)] text-[var(--aside-ink)]",
				large
					? "right-4 bottom-4 px-2 py-1 text-sm leading-5 rounded-md"
					: "left-2 bottom-2 px-1.5 py-0.5 text-sm leading-5 rounded",
			)}
		>
			{text}
		</span>
	);
}

function WhoCanWatch({ video }: { video: LibraryVideo }) {
	let content: ReactNode;
	if (video.isPublic) {
		content = (
			<>
				{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
				<img src={ICON("link")} alt="" width={16} height={16} />
				<span className="truncate">Anyone with the link</span>
			</>
		);
	} else if (video.recipients.length > 0) {
		const first = video.recipients[0] ?? "";
		const more = video.recipients.length - 1;
		content = (
			<>
				<span className="flex justify-center items-center rounded-full size-6 shrink-0 bg-[var(--aside-row-on)] text-[10px] font-bold leading-3">
					{initials(first)}
				</span>
				<span className="truncate">
					{first}
					{more > 0 ? ` +${more}` : ""}
				</span>
			</>
		);
	} else if (video.teamName) {
		content = (
			<>
				{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
				<img src={ICON("lock")} alt="" width={16} height={16} />
				<span className="truncate">{video.teamName}</span>
			</>
		);
	} else {
		content = (
			<>
				{/* biome-ignore lint/performance/noImgElement: static 16px icon */}
				<img src={ICON("lock")} alt="" width={16} height={16} />
				<span className="truncate">Only you</span>
			</>
		);
	}
	return (
		<div className="flex gap-2 items-center h-6 min-w-0 text-sm leading-5">
			{content}
		</div>
	);
}

function CopyLink({ video }: { video: LibraryVideo }) {
	const { webUrl } = usePublicEnv();
	const [copied, setCopied] = useState(false);
	return (
		<button
			type="button"
			onClick={async () => {
				try {
					await navigator.clipboard.writeText(videoShareUrl(webUrl, video.id));
				} catch {
					toast.error("Couldn't copy the link. Try again.");
					return;
				}
				toast.success("Link copied");
				setCopied(true);
				setTimeout(() => setCopied(false), 2000);
			}}
			className="relative z-10 px-4 min-h-11 text-sm font-semibold leading-5 whitespace-nowrap rounded-full border transition-colors shrink-0 border-[rgba(13,42,27,0.16)] hover:bg-[var(--aside-page)] hover:border-[var(--aside-green)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
		>
			{copied ? "Copied" : "Copy link"}
		</button>
	);
}

function Row({
	video,
	now,
	onRemoved,
}: {
	video: LibraryVideo;
	now: Date;
	onRemoved: (id: Video.VideoId) => void;
}) {
	const status = rowStatus(facts(video), now);
	// After a delete the row folds away (height and fade) before it leaves the list.
	const [leaving, setLeaving] = useState(false);
	const onDeleted = () => {
		setLeaving(true);
		setTimeout(() => onRemoved(video.id), 320);
	};
	const statusBlock = (
		<div className="flex flex-col min-w-0">
			<span
				className={clsx(
					"text-sm leading-5 truncate",
					status.strong
						? "font-semibold"
						: "font-medium text-[var(--aside-ink-soft)]",
				)}
			>
				{status.headline}
			</span>
			{status.detail && (
				<span className="text-sm leading-5 truncate text-[var(--aside-ink-soft)]">
					{status.detail}
				</span>
			)}
		</div>
	);
	return (
		<div
			className={clsx(
				"grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
				leaving ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
			)}
			aria-hidden={leaving || undefined}
		>
			<div className="overflow-hidden min-h-0">
				<div className="flex relative gap-4 items-center px-2 py-4 rounded-xl transition-colors group sm:gap-6 sm:p-3 hover:bg-[var(--aside-page)]/70">
					<Link
						href={`/s/${video.id}`}
						className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--aside-green)]"
						aria-label={video.name}
					/>
					<div className="overflow-hidden relative self-start rounded-lg shrink-0 w-[112px] aspect-video sm:self-auto sm:w-[160px] bg-[#e6ebdf]">
						<Thumb video={video} />
						<Duration seconds={video.duration} />
					</div>
					<div className="flex flex-col flex-1 gap-1 min-w-0">
						<span className="text-[15px] font-semibold leading-6 truncate sm:text-base">
							{video.name}
						</span>
						<span className="text-sm leading-5 text-[var(--aside-ink-soft)]">
							{rowDate(new Date(video.createdAt), now)}
						</span>
						<div className="flex flex-col gap-1 mt-1 md:hidden">
							<WhoCanWatch video={video} />
							<div className="flex gap-2 justify-between items-end">
								{statusBlock}
								<div className="flex gap-2 sm:hidden">
									<CopyLink video={video} />
									<DeleteVideo video={video} onDeleted={onDeleted} />
								</div>
							</div>
						</div>
					</div>
					<div className="hidden shrink-0 md:block md:w-[184px]">
						<WhoCanWatch video={video} />
					</div>
					<div className="hidden shrink-0 md:block md:w-[184px]">
						{statusBlock}
					</div>
					<div className="hidden gap-2 items-center sm:flex">
						<CopyLink video={video} />
						<DeleteVideo video={video} onDeleted={onDeleted} />
					</div>
				</div>
			</div>
		</div>
	);
}
