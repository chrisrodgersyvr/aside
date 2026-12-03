"use client";

import clsx from "clsx";
import {
	type ComponentProps,
	forwardRef,
	useCallback,
	useEffect,
	useImperativeHandle,
	useRef,
} from "react";
import { SignedImageUrl } from "@/components/SignedImageUrl";

export interface StageCameraBubbleHandle {
	stopStream: () => void;
}

export interface StageCameraBubbleProps {
	cameraId: string | null;
	variant?: "edge" | "center";
	portraitImage?: ComponentProps<typeof SignedImageUrl>["image"];
	portraitName?: string | null;
}

export const StageCameraBubble = forwardRef<
	StageCameraBubbleHandle,
	StageCameraBubbleProps
>(({ cameraId, variant = "edge", portraitImage, portraitName }, ref) => {
	const videoRef = useRef<HTMLVideoElement>(null);
	const streamRef = useRef<MediaStream | null>(null);

	const stopStream = useCallback(() => {
		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) track.stop();
			streamRef.current = null;
		}
		if (videoRef.current) videoRef.current.srcObject = null;
	}, []);

	useImperativeHandle(ref, () => ({ stopStream }), [stopStream]);

	useEffect(() => {
		if (!cameraId) return;
		let cancelled = false;
		navigator.mediaDevices
			?.getUserMedia({ video: { deviceId: { exact: cameraId } } })
			.then((s) => {
				if (cancelled) {
					for (const t of s.getTracks()) t.stop();
					return;
				}
				streamRef.current = s;
				if (videoRef.current) videoRef.current.srcObject = s;
			})
			.catch(() => {});
		return () => {
			cancelled = true;
			stopStream();
		};
	}, [cameraId, stopStream]);

	return (
		<div
			className={clsx(
				"aside-face shadow-[0_0_0_4px_#0D2A1B]",
				variant === "edge"
					? "left-4 bottom-0 size-[88px] translate-y-1/2 sm:left-0 sm:top-1/2 sm:bottom-auto sm:size-[176px] sm:-translate-x-6 sm:-translate-y-1/2 min-[1280px]:sm:-translate-x-1/2"
					: "!relative size-[160px] shrink-0 sm:size-[208px]",
			)}
			aria-hidden
		>
			{cameraId ? (
				<video
					ref={videoRef}
					autoPlay
					muted
					playsInline
					className="-scale-x-100"
				/>
			) : (
				<SignedImageUrl
					image={portraitImage}
					name={portraitName ?? "Aside"}
					className="size-full rounded-full"
					letterClass="aside-display text-5xl sm:text-7xl"
				/>
			)}
		</div>
	);
});

StageCameraBubble.displayName = "StageCameraBubble";
