"use client";

import { ImageUpload } from "@cap/web-domain";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SignedImageUrl } from "@/components/SignedImageUrl";

const buttonClass =
	"px-6 h-12 text-base font-semibold leading-5 whitespace-nowrap rounded-full bg-white transition-colors shadow-[inset_0_0_0_1px_rgba(13,42,27,0.2)] hover:bg-[var(--aside-row-on)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]";

interface ProfileImageProps {
	initialPreviewUrl?: ImageUpload.ImageUrl | null;
	onChange?: (file: File | null) => void;
	onRemove?: () => void;
	disabled?: boolean;
	isUploading?: boolean;
	isRemoving?: boolean;
	userName?: string | null;
}

export function ProfileImage({
	initialPreviewUrl,
	onChange,
	onRemove,
	disabled = false,
	isUploading = false,
	isRemoving = false,
	userName,
}: ProfileImageProps) {
	const [previewUrl, setPreviewUrl] = useState<ImageUpload.ImageUrl | null>(
		initialPreviewUrl || null,
	);
	const [isLocalPreview, setIsLocalPreview] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (initialPreviewUrl !== undefined) {
			setPreviewUrl(initialPreviewUrl);
			setIsLocalPreview(false);
		}
	}, [initialPreviewUrl]);

	const handleFileChange = () => {
		const file = fileInputRef.current?.files?.[0];
		if (!file) return;
		if (file.size > 1024 * 1024) {
			toast.error("The photo must be 1 MB or smaller.");
			return;
		}
		if (previewUrl && isLocalPreview) URL.revokeObjectURL(previewUrl);
		setPreviewUrl(ImageUpload.ImageUrl.make(URL.createObjectURL(file)));
		setIsLocalPreview(true);
		onChange?.(file);
	};

	const handleRemove = () => {
		if (previewUrl && isLocalPreview) URL.revokeObjectURL(previewUrl);
		setPreviewUrl(null);
		setIsLocalPreview(false);
		if (fileInputRef.current) fileInputRef.current.value = "";
		onRemove?.();
	};

	const busy = disabled || isUploading || isRemoving;

	return (
		<div className="flex flex-wrap gap-x-5 gap-y-4 items-center">
			<SignedImageUrl
				image={previewUrl}
				name={userName || "You"}
				letterClass="text-4xl"
				className="!size-24 shrink-0 ring-4 ring-[var(--aside-lime)] ring-offset-4 ring-offset-white"
			/>
			<input
				type="file"
				className="hidden"
				accept="image/jpeg, image/jpg, image/png"
				ref={fileInputRef}
				onChange={handleFileChange}
				disabled={busy}
			/>
			<div className="flex gap-2 items-center">
				<button
					type="button"
					className={buttonClass}
					disabled={busy}
					onClick={() => fileInputRef.current?.click()}
				>
					{isUploading
						? "Uploading"
						: previewUrl
							? "Replace photo"
							: "Upload photo"}
				</button>
				{(previewUrl || isRemoving) && (
					<button
						type="button"
						className={buttonClass}
						disabled={busy}
						onClick={handleRemove}
					>
						{isRemoving ? "Removing" : "Remove"}
					</button>
				)}
			</div>
		</div>
	);
}
