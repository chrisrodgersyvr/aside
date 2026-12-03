"use client";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@cap/ui";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import Link from "next/link";
import {
	type ReactElement,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { useDashboardContext } from "../../../Contexts";
import {
	CameraPreviewWindow,
	type CameraPreviewWindowHandle,
} from "./CameraPreviewWindow";
import { CameraToggle, readCameraOn, writeCameraOn } from "./camera-toggle";
import { DeviceSelect } from "./device-select";
import { InProgressRecordingBar } from "./InProgressRecordingBar";
import { MicrophoneUnavailablePrompt } from "./MicrophoneUnavailablePrompt";
import { NoMicrophonePrompt } from "./NoMicrophonePrompt";
import {
	rememberNoMicrophoneAnswered,
	shouldConfirmNoMicrophone,
} from "./no-microphone-confirm";
import { RecordingButton } from "./RecordingButton";
import {
	type RecordingMode,
	RecordingModeSelector,
} from "./RecordingModeSelector";
import { RecorderStage } from "./recorder-stage";
import { SettingsPanel } from "./SettingsPanel";
import type { StageCameraBubbleHandle } from "./StageCameraBubble";
import { ghostButton, limeButton } from "./ui-buttons";
import { getUploadPercent } from "./upload-progress";
import { useCameraDevices } from "./useCameraDevices";
import { useDevicePreferences } from "./useDevicePreferences";
import { useDialogInteractions } from "./useDialogInteractions";
import { useMediaPermission } from "./useMediaPermission";
import { useMicrophoneDevices } from "./useMicrophoneDevices";
import { useWebRecorder } from "./useWebRecorder";
import { dialogVariants } from "./web-recorder-constants";
import { WebRecorderDialogHeader } from "./web-recorder-dialog-header";

const COUNTDOWN_SECONDS = 3;

const recoveredRecordingTimeFormatter = new Intl.DateTimeFormat(undefined, {
	dateStyle: "medium",
	timeStyle: "short",
});

const waitForNextFrame = () =>
	new Promise<void>((resolve) => {
		if (typeof window === "undefined") {
			resolve();
			return;
		}

		window.requestAnimationFrame(() => resolve());
	});

const useStageHidden = (active: boolean, phase: string) => {
	const [hidden, setHidden] = useState(false);

	// biome-ignore lint/correctness/useExhaustiveDependencies: the stage element is re-queried when the phase changes
	useEffect(() => {
		if (!active) {
			setHidden(false);
			return;
		}
		let documentHidden = document.visibilityState === "hidden";
		let offscreen = false;
		const update = () => setHidden(documentHidden || offscreen);
		const onVisibility = () => {
			documentHidden = document.visibilityState === "hidden";
			update();
		};
		document.addEventListener("visibilitychange", onVisibility);
		const stage = document.querySelector("[data-recorder-stage]");
		const observer =
			stage && typeof IntersectionObserver !== "undefined"
				? new IntersectionObserver(([entry]) => {
						offscreen = !entry?.isIntersecting;
						update();
					})
				: null;
		if (stage) observer?.observe(stage);
		else offscreen = true;
		update();
		return () => {
			document.removeEventListener("visibilitychange", onVisibility);
			observer?.disconnect();
		};
	}, [active, phase]);

	return hidden;
};

export const WebRecorderDialog = ({
	trigger,
	variant = "dialog",
}: {
	trigger?: ReactElement;
	variant?: "dialog" | "page";
}) => {
	const isPage = variant === "page";
	const [dialogOpen, setOpen] = useState(false);
	const open = isPage || dialogOpen;
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [recordingMode, setRecordingMode] =
		useState<RecordingMode>("fullscreen");
	// Whether the face circle records with the screen. Remembered between visits.
	const [cameraOn, setCameraOnState] = useState(true);
	useEffect(() => setCameraOnState(readCameraOn()), []);
	const setCameraOn = useCallback((on: boolean) => {
		setCameraOnState(on);
		writeCameraOn(on);
	}, []);
	const [noMicPromptOpen, setNoMicPromptOpen] = useState(false);
	const [requestingMic, setRequestingMic] = useState(false);
	const dialogContentRef = useRef<HTMLDivElement>(null);
	const startSoundRef = useRef<HTMLAudioElement | null>(null);
	const stopSoundRef = useRef<HTMLAudioElement | null>(null);
	const cameraPreviewRef = useRef<CameraPreviewWindowHandle>(null);
	const stageBubbleRef = useRef<StageCameraBubbleHandle>(null);

	useEffect(() => {
		if (typeof window === "undefined") {
			return;
		}

		const startSound = new Audio("/sounds/start-recording.ogg");
		startSound.preload = "auto";
		const stopSound = new Audio("/sounds/stop-recording.ogg");
		stopSound.preload = "auto";

		startSoundRef.current = startSound;
		stopSoundRef.current = stopSound;

		return () => {
			startSound.pause();
			stopSound.pause();
			startSoundRef.current = null;
			stopSoundRef.current = null;
		};
	}, []);

	const playAudio = useCallback((audio: HTMLAudioElement | null) => {
		if (!audio) {
			return;
		}
		audio.currentTime = 0;
		void audio.play().catch(() => {
			/* ignore */
		});
	}, []);

	const handleRecordingStartSound = useCallback(() => {
		playAudio(startSoundRef.current);
	}, [playAudio]);

	const handleRecordingStopSound = useCallback(() => {
		playAudio(stopSoundRef.current);
	}, [playAudio]);

	const { activeOrganization, user } = useDashboardContext();
	const organisationId = activeOrganization?.organization.id;
	const { devices: availableMics, refresh: refreshMics } =
		useMicrophoneDevices(open);
	const { devices: availableCameras, refresh: refreshCameras } =
		useCameraDevices(open);

	const {
		rememberDevices,
		selectedCameraId,
		selectedMicId,
		setSelectedCameraId,
		isMicExplicitlyOff,
		handleCameraChange,
		handleMicChange,
		handleRememberDevicesChange,
	} = useDevicePreferences({
		open,
		availableCameras,
		availableMics,
	});

	const micEnabled = selectedMicId !== null;
	const { requestPermission: requestMicPermission } = useMediaPermission(
		"microphone",
		open,
	);

	useEffect(() => {
		if (micEnabled) setNoMicPromptOpen(false);
	}, [micEnabled]);

	useEffect(() => {
		if (
			(recordingMode === "camera" || cameraOn) &&
			!selectedCameraId &&
			availableCameras.length > 0
		) {
			setSelectedCameraId(availableCameras[0]?.deviceId ?? null);
		}
	}, [
		recordingMode,
		cameraOn,
		selectedCameraId,
		availableCameras,
		setSelectedCameraId,
	]);

	// The device stays chosen while the camera is off, so turning it back on
	// returns to the same camera. Camera-only recording (phones) ignores the switch.
	const activeCameraId =
		recordingMode === "camera" || cameraOn ? selectedCameraId : null;

	const {
		phase,
		durationMs,
		chunkUploads,
		errorDownload,
		canRetryUpload,
		retryUpload,
		prepareNewRecording,
		completedShareUrl,
		recoveredDownloads,
		isSettingUp,
		countdown,
		cancelCountdown,
		isMicrophoneUnavailable,
		respondToMicrophoneFailure,
		isRecording,
		isBusy,
		isRestarting,
		canStartRecording,
		isBrowserSupported,
		supportsDisplayRecording,
		supportCheckCompleted,
		startRecording,
		pauseRecording,
		resumeRecording,
		stopRecording,
		openCompletedShareUrl,
		restartRecording,
		resetState,
		dismissRecoveredDownload,
	} = useWebRecorder({
		organisationId,
		selectedMicId,
		micEnabled,
		recordingMode,
		selectedCameraId: activeCameraId,
		countdownSeconds: COUNTDOWN_SECONDS,
		onRecordingSurfaceDetected: (mode) => {
			setRecordingMode(mode);
		},
		onRecordingStart: handleRecordingStartSound,
		onRecordingStop: handleRecordingStopSound,
	});

	const screenUnavailable = supportCheckCompleted && !supportsDisplayRecording;
	const cannotRecord =
		supportCheckCompleted && !isBrowserSupported && recordingMode === "camera";

	useEffect(() => {
		if (!screenUnavailable || recordingMode === "camera") {
			return;
		}

		setRecordingMode("camera");
	}, [screenUnavailable, recordingMode]);

	const {
		handlePointerDownOutside,
		handleFocusOutside,
		handleInteractOutside,
	} = useDialogInteractions({
		dialogContentRef,
		isRecording,
		isBusy,
	});

	const handleOpenChange = (next: boolean) => {
		if (!next && countdown !== null) {
			cancelCountdown();
			return;
		}

		if (!next && isBusy) {
			toast.info("Keep this window open until the upload finishes.");
			return;
		}

		if (!next) {
			void resetState();
			setSelectedCameraId(null);
			setRecordingMode("fullscreen");
			setSettingsOpen(false);
			setNoMicPromptOpen(false);
		}
		setOpen(next);
	};

	const handleStopClick = () => {
		stopRecording().catch((err: unknown) => {
			console.error("Stop recording error", err);
		});
	};

	const beginRecording = useCallback(async () => {
		if (recordingMode === "camera") {
			stageBubbleRef.current?.stopStream();
			cameraPreviewRef.current?.stopStream();
			await waitForNextFrame();
		}

		await startRecording();
	}, [recordingMode, startRecording]);

	const handleStartClick = useCallback(async () => {
		if (
			shouldConfirmNoMicrophone({
				micEnabled,
				micExplicitlyOff: isMicExplicitlyOff(),
			})
		) {
			setNoMicPromptOpen(true);
			return;
		}

		await beginRecording();
	}, [micEnabled, isMicExplicitlyOff, beginRecording]);

	const handleRecordWithoutMicrophone = () => {
		rememberNoMicrophoneAnswered();
		setNoMicPromptOpen(false);
		void beginRecording();
	};

	const handleTurnOnMicrophone = async () => {
		setRequestingMic(true);
		try {
			if (await requestMicPermission()) {
				rememberNoMicrophoneAnswered();
				await refreshMics();
				setNoMicPromptOpen(false);
			}
		} catch (error) {
			console.error("Microphone permission request failed", error);
			toast.error(
				"Could not reach your microphone. Check browser permissions.",
			);
		} finally {
			setRequestingMic(false);
		}
	};

	useEffect(() => {
		if (!isPage || countdown === null) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") cancelCountdown();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [isPage, countdown, cancelCountdown]);

	const handleClose = () => {
		if (isPage) return;
		if (!isBusy) {
			handleOpenChange(false);
		}
	};

	const handleNewRecording = async () => {
		if (await prepareNewRecording()) setOpen(true);
	};

	const finishing =
		phase === "creating" || phase === "uploading" || phase === "converting";
	const uploadPercent = getUploadPercent(chunkUploads);
	const stageHidden = useStageHidden(open, phase);
	const showInProgressBar =
		stageHidden && (isRecording || finishing || phase === "error");
	const showCameraPreview =
		Boolean(activeCameraId) &&
		recordingMode !== "camera" &&
		(isSettingUp || isRecording);

	const renderControls = () => {
		if (isMicrophoneUnavailable) {
			return (
				<MicrophoneUnavailablePrompt onRespond={respondToMicrophoneFailure} />
			);
		}

		if (isRecording) {
			const isPaused = phase === "paused";
			return (
				<div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
					<div className="flex gap-2">
						<button
							type="button"
							onClick={() =>
								void (isPaused ? resumeRecording() : pauseRecording())
							}
							className={`${ghostButton} flex-1 sm:flex-none`}
						>
							{isPaused ? (
								<Play className="size-4" aria-hidden />
							) : (
								<Pause className="size-4" aria-hidden />
							)}
							{isPaused ? "Resume" : "Pause"}
						</button>
						<button
							type="button"
							disabled={isRestarting}
							onClick={() => void restartRecording()}
							className={`${ghostButton} flex-1 sm:flex-none`}
						>
							<RotateCcw className="size-4" aria-hidden />
							Restart
						</button>
					</div>
					<div className="hidden flex-1 sm:block" />
					<button
						type="button"
						disabled={isRestarting}
						onClick={handleStopClick}
						className={`${limeButton} w-full pl-6 pr-8 sm:w-auto`}
					>
						<span className="size-5 rounded-[5px] bg-[#0D2A1B]" aria-hidden />
						Stop
					</button>
				</div>
			);
		}

		if (finishing) {
			return <div className="h-14" aria-hidden />;
		}

		if (phase === "completed" && completedShareUrl) {
			return (
				<div className="flex flex-col gap-4 rounded-3xl bg-[#EEF5E4]/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<p className="aside-display text-[22px] leading-7">
							Your link is ready
						</p>
						<p className="mt-1 text-[14px] leading-5 text-[#EEF5E4]/70">
							If your video did not open on its own, open it here.
						</p>
					</div>
					<div className="flex flex-col gap-2 sm:flex-row">
						<button
							type="button"
							onClick={openCompletedShareUrl}
							className={limeButton}
						>
							Open video
						</button>
						<button
							type="button"
							onClick={() => void handleNewRecording()}
							className={`${ghostButton} h-14`}
						>
							New recording
						</button>
					</div>
				</div>
			);
		}

		if (phase === "error") {
			return (
				<div className="flex flex-col gap-2 sm:flex-row sm:items-center">
					{canRetryUpload && (
						<button
							type="button"
							onClick={() => void retryUpload()}
							className={limeButton}
						>
							Retry upload
						</button>
					)}
					{errorDownload && (
						<a
							href={errorDownload.url}
							download={errorDownload.fileName}
							className={`${ghostButton} h-14`}
						>
							Download recording
						</a>
					)}
					<button
						type="button"
						onClick={() => void handleNewRecording()}
						className={`${ghostButton} h-14`}
					>
						New recording
					</button>
				</div>
			);
		}

		if (cannotRecord) {
			return null;
		}

		return (
			<div className="flex flex-wrap items-center gap-x-3 gap-y-4">
				{!screenUnavailable && (
					<RecordingModeSelector
						mode={recordingMode}
						disabled={isBusy}
						onModeChange={setRecordingMode}
					/>
				)}
				<div
					className={
						screenUnavailable ? "grid w-full grid-cols-2 gap-2" : "contents"
					}
				>
					{screenUnavailable ? (
						<DeviceSelect
							kind="camera"
							devices={availableCameras}
							selectedId={selectedCameraId}
							dialogOpen={open}
							disabled={isBusy}
							onChange={handleCameraChange}
							onRefresh={refreshCameras}
						/>
					) : (
						<div className="flex w-full flex-wrap items-start gap-2 sm:w-auto sm:flex-nowrap">
							<CameraToggle
								on={cameraOn}
								disabled={isBusy}
								onChange={setCameraOn}
							/>
							{cameraOn && (
								<DeviceSelect
									kind="camera"
									devices={availableCameras}
									selectedId={selectedCameraId}
									dialogOpen={open}
									disabled={isBusy}
									hideOff
									onChange={handleCameraChange}
									onRefresh={refreshCameras}
								/>
							)}
						</div>
					)}
					<DeviceSelect
						kind="microphone"
						devices={availableMics}
						selectedId={selectedMicId}
						dialogOpen={open}
						disabled={isBusy}
						onChange={handleMicChange}
						onRefresh={refreshMics}
					/>
				</div>
				<div className="hidden flex-1 sm:block" />
				{noMicPromptOpen ? (
					<NoMicrophonePrompt
						isRequesting={requestingMic}
						onTurnOnMicrophone={handleTurnOnMicrophone}
						onRecordWithout={handleRecordWithoutMicrophone}
					/>
				) : (
					<RecordingButton
						disabled={!canStartRecording || isBusy}
						starting={isSettingUp}
						onStart={handleStartClick}
					/>
				)}
			</div>
		);
	};

	const panel = (
		<AnimatePresence mode="wait">
			{open && (
				<motion.div
					variants={dialogVariants}
					initial="hidden"
					animate="visible"
					exit="exit"
					className={`aside-grain relative flex flex-col rounded-3xl bg-[#0D2A1B] px-4 pb-6 pt-5 text-[14px] text-[#EEF5E4] sm:px-6 sm:pb-6 sm:pt-6 [&>*]:shrink-0 ${isPage ? "" : "max-h-[calc(100vh-32px)] overflow-y-auto sm:max-h-none sm:overflow-visible"}`}
					style={{ fontFamily: "var(--font-ui), sans-serif" }}
				>
					<SettingsPanel
						open={settingsOpen}
						rememberDevices={rememberDevices}
						onClose={() => setSettingsOpen(false)}
						onRememberDevicesChange={handleRememberDevicesChange}
					/>
					<WebRecorderDialogHeader
						isBusy={isBusy}
						showLogo={!isPage}
						showClose={!isPage}
						onClose={handleClose}
						onSettings={() => setSettingsOpen(true)}
					/>
					<div className="mt-5 sm:mt-6">
						<RecorderStage
							mode={recordingMode}
							phase={phase}
							isSettingUp={isSettingUp}
							countdown={countdown}
							isRecording={isRecording}
							durationMs={durationMs}
							uploadPercent={uploadPercent}
							cameraId={activeCameraId}
							portraitImage={user.imageUrl}
							portraitName={user.name}
							bubbleRef={stageBubbleRef}
							cannotRecord={cannotRecord}
							phoneNote={screenUnavailable && !cannotRecord}
							cameraOff={!cameraOn}
							onNavigateAway={() => handleOpenChange(false)}
							onCancelCountdown={cancelCountdown}
						/>
					</div>
					<div
						className={
							phase === "idle" && !cannotRecord ? "mt-16 sm:mt-6" : "mt-6"
						}
					>
						{renderControls()}
					</div>
					{screenUnavailable && !cannotRecord && phase === "idle" && (
						<Link
							href="/dashboard/caps"
							onClick={() => handleOpenChange(false)}
							className="mt-4 inline-flex min-h-11 items-center self-start rounded-full px-3 py-3 text-[14px] font-medium text-[#EEF5E4]/80 underline underline-offset-4 hover:text-[#EEF5E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E]"
						>
							Back to library
						</Link>
					)}
					{phase === "idle" && recoveredDownloads.length > 0 && (
						<div className="mt-6 rounded-3xl bg-[#EEF5E4]/[0.06] p-5">
							<p className="aside-display text-[20px] leading-6">
								Recovered recordings
							</p>
							<p className="mt-1 text-[14px] leading-5 text-[#EEF5E4]/70">
								These were saved on this computer before they finished
								uploading.
							</p>
							<ul className="mt-4 flex flex-col gap-2">
								{recoveredDownloads.map((download) => (
									<li
										key={download.id}
										className="flex flex-col gap-3 rounded-2xl bg-[#EEF5E4]/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
									>
										<div className="min-w-0">
											<div className="truncate text-[14px] font-semibold">
												{download.fileName}
											</div>
											<div className="text-[13px] text-[#EEF5E4]/60">
												{recoveredRecordingTimeFormatter.format(
													new Date(download.createdAt),
												)}
											</div>
										</div>
										<div className="flex shrink-0 items-center gap-2">
											<a
												href={download.url}
												download={download.fileName}
												className="inline-flex h-10 items-center rounded-full bg-[#C6F26E] px-5 text-[14px] font-bold text-[#0D2A1B] transition-colors hover:bg-[#b5e45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EEF5E4]"
											>
												Download
											</a>
											<button
												type="button"
												className="inline-flex h-10 items-center rounded-full px-4 text-[14px] font-medium text-[#EEF5E4]/70 transition-colors hover:text-[#EEF5E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F26E]"
												onClick={() => dismissRecoveredDownload(download.id)}
											>
												Dismiss
											</button>
										</div>
									</li>
								))}
							</ul>
						</div>
					)}
				</motion.div>
			)}
		</AnimatePresence>
	);

	return (
		<>
			{isPage ? (
				<div className="mx-auto w-full max-w-[1280px]">{panel}</div>
			) : (
				<Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
					{trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
					<DialogContent
						ref={dialogContentRef}
						className="w-[min(1280px,calc(100vw-32px))] max-w-none border-none bg-transparent p-0 [&>button]:hidden"
						onPointerDownOutside={handlePointerDownOutside}
						onFocusOutside={handleFocusOutside}
						onInteractOutside={handleInteractOutside}
						onEscapeKeyDown={(event) => {
							if (isBusy && countdown === null) event.preventDefault();
						}}
					>
						<DialogTitle className="sr-only">New recording</DialogTitle>
						{panel}
					</DialogContent>
				</Dialog>
			)}
			{showInProgressBar && (
				<InProgressRecordingBar
					phase={phase}
					durationMs={durationMs}
					uploadPercent={uploadPercent}
					onRetryUpload={canRetryUpload ? retryUpload : undefined}
					onStop={handleStopClick}
					onPause={pauseRecording}
					onResume={resumeRecording}
					onRestart={restartRecording}
					isRestarting={isRestarting}
				/>
			)}
			{showCameraPreview && activeCameraId && (
				<CameraPreviewWindow
					ref={cameraPreviewRef}
					cameraId={activeCameraId}
					onClose={() => setCameraOn(false)}
				/>
			)}
		</>
	);
};
