"use client";

import { Option } from "effect";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { AsideDialog } from "@/components/AsideDialog";
import { useEffectMutation, useRpcClient } from "@/lib/EffectRuntime";

interface Props {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export const NewFolderDialog = ({ open, onOpenChange }: Props) => {
	const [folderName, setFolderName] = useState("");
	const router = useRouter();
	const rpc = useRpcClient();
	const nameId = useId();
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (!open) {
			setFolderName("");
			return;
		}
		const frame = requestAnimationFrame(() => inputRef.current?.focus());
		return () => cancelAnimationFrame(frame);
	}, [open]);

	const createFolder = useEffectMutation({
		mutationFn: (name: string) =>
			rpc.FolderCreate({
				name,
				color: "normal",
				public: false,
				spaceId: Option.none(),
				parentId: Option.none(),
			}),
		onSuccess: () => {
			onOpenChange(false);
			router.refresh();
			toast.success("Folder created");
		},
		onError: () => toast.error("Could not create the folder"),
	});

	const name = folderName.trim();
	const canCreate = name.length > 0 && !createFolder.isPending;
	const submit = () => {
		if (canCreate) createFolder.mutate(name);
	};

	return (
		<AsideDialog open={open} onOpenChange={onOpenChange} title="New folder">
			<form
				className="flex flex-col gap-6"
				onSubmit={(event) => {
					event.preventDefault();
					submit();
				}}
			>
				<div className="flex flex-col gap-2">
					<label htmlFor={nameId} className="text-sm font-semibold leading-5">
						Folder name
					</label>
					<input
						id={nameId}
						type="text"
						value={folderName}
						maxLength={255}
						placeholder="Weekly updates"
						ref={inputRef}
						disabled={createFolder.isPending}
						onChange={(event) => setFolderName(event.target.value)}
						className="px-5 w-full h-14 text-base leading-6 bg-white rounded-2xl outline-none transition-shadow shadow-[inset_0_0_0_1px_rgba(13,42,27,0.14)] placeholder:text-[#8a968c] focus:shadow-[inset_0_0_0_2px_var(--aside-green)] disabled:opacity-60"
					/>
				</div>
				<div className="flex gap-2 justify-end">
					<button
						type="button"
						onClick={() => onOpenChange(false)}
						className="px-5 h-12 text-sm font-semibold rounded-full transition-colors hover:bg-[var(--aside-field)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={!canCreate}
						className="aside-pill px-7 h-12 text-sm font-bold rounded-full transition-[filter] bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 disabled:bg-[var(--aside-lime)]/55 disabled:text-[var(--aside-green)]/60 disabled:hover:brightness-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)] focus-visible:ring-offset-2"
					>
						{createFolder.isPending ? "Creating" : "Create"}
					</button>
				</div>
			</form>
		</AsideDialog>
	);
};
