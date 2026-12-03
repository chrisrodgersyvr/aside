"use client";

import clsx from "clsx";

// Brand avatars: deep green with lime initials for everyone, so initials
// never pick up off-brand colours.
const avatarDefaultPalette = Array.from({ length: 26 }, () => "bg-[#0D2A1B]");

const avatarTextPalette = Array.from({ length: 26 }, () => "text-[#C6F26E]");

export interface AvatarProps {
	name: string | null | undefined;
	imageUrl?: string | null;
	className?: string;
	letterClass?: string;
	noFallback?: boolean;
}

export const Avatar: React.FC<AvatarProps> = ({
	name,
	imageUrl,
	className = "",
	letterClass = "text-xs",
}) => {
	if (imageUrl) {
		return (
			<img
				src={imageUrl}
				alt={name ?? "Avatar"}
				className={clsx("object-cover rounded-full size-4", className)}
				loading="lazy"
				referrerPolicy="no-referrer"
			/>
		);
	}

	const initial = Array.from(name?.trim() ?? "")[0]?.toUpperCase() || "A";
	const charCode = initial.charCodeAt(0);
	const isAlpha = charCode >= 65 && charCode <= 90;
	const colorIndex = isAlpha ? charCode - 65 : 25; // fallback to last color for non-alpha
	const bgColor = avatarDefaultPalette[colorIndex];
	const textColor = avatarTextPalette[colorIndex];

	return (
		<div
			className={clsx(
				"flex justify-center items-center rounded-full size-4",
				bgColor,
				className,
			)}
		>
			<span className={clsx(letterClass, textColor)}>{initial}</span>
		</div>
	);
};
