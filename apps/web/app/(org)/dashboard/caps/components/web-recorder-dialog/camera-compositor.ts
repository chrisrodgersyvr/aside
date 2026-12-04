/**
 * Bakes the camera circle into a screen recording.
 *
 * The screen capture (a tab or a window) never contains the Aside page, so
 * the face circle the recorder shows is drawn into the recorded frames here.
 * Frames are pushed on a clock that runs in a Worker: Chrome throttles
 * requestAnimationFrame and page timers in a hidden tab, and the Aside tab is
 * hidden whenever the person records another tab or window. Worker timers
 * and the messages they post are not throttled, so the output stays at a
 * steady frame rate.
 *
 * Chrome path: MediaStreamTrackProcessor reads screen and camera frames
 * (stream reads keep flowing in a hidden tab), an OffscreenCanvas draws them,
 * and MediaStreamTrackGenerator turns the result back into a track.
 * Other browsers: hidden video elements and canvas.captureStream().
 */

export const CAMERA_RING_COLOR = "#c6f26e";

export interface CameraBubbleGeometry {
	/** Left edge of the circle, in output pixels. */
	x: number;
	/** Top edge of the circle, in output pixels. */
	y: number;
	diameter: number;
	ringWidth: number;
}

/**
 * Where the circle sits: bottom left, about a tenth of the frame width (the
 * viewer's avatar bubble is 96px on a player about 1000px wide), its top at
 * 55% of the height like the viewer bubble, always fully inside the frame.
 */
export const cameraBubbleGeometry = (
	width: number,
	height: number,
): CameraBubbleGeometry => {
	const diameter = Math.max(
		48,
		Math.round(Math.min(width * 0.1, height * 0.3)),
	);
	const margin = Math.round(diameter * 0.2);
	const y = Math.max(
		margin,
		Math.min(Math.round(height * 0.55), height - diameter - margin),
	);
	return {
		x: margin,
		y,
		diameter,
		ringWidth: Math.max(2, Math.round(diameter * 0.035)),
	};
};

/** Area of a source that fills a square (object-fit: cover, centred). */
export const coverSquare = (sourceWidth: number, sourceHeight: number) => {
	const side = Math.min(sourceWidth, sourceHeight);
	return {
		sx: Math.round((sourceWidth - side) / 2),
		sy: Math.round((sourceHeight - side) / 2),
		side,
	};
};

/** Fit a source inside the output, centred (object-fit: contain). */
export const containRect = (
	sourceWidth: number,
	sourceHeight: number,
	width: number,
	height: number,
) => {
	const scale = Math.min(width / sourceWidth, height / sourceHeight);
	const w = Math.round(sourceWidth * scale);
	const h = Math.round(sourceHeight * scale);
	return {
		dx: Math.round((width - w) / 2),
		dy: Math.round((height - h) / 2),
		dw: w,
		dh: h,
	};
};

/**
 * A screen surface the face circle is baked into. A full screen capture
 * already shows the floating camera preview, so baking it in there would
 * put two faces in the video.
 */
export const shouldBakeCamera = (displaySurface: string | undefined | null) =>
	displaySurface !== "monitor";

type Drawable = CanvasImageSource & object;
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const drawComposite = (
	ctx: Ctx2D,
	width: number,
	height: number,
	screen: { source: Drawable; width: number; height: number } | null,
	camera: { source: Drawable; width: number; height: number } | null,
	mirror: boolean,
) => {
	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, width, height);
	if (screen && screen.width > 0 && screen.height > 0) {
		const r = containRect(screen.width, screen.height, width, height);
		ctx.drawImage(screen.source, r.dx, r.dy, r.dw, r.dh);
	}
	if (!camera || !(camera.width > 0) || !(camera.height > 0)) return;
	const g = cameraBubbleGeometry(width, height);
	const crop = coverSquare(camera.width, camera.height);
	const radius = g.diameter / 2;
	const cx = g.x + radius;
	const cy = g.y + radius;
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.closePath();
	ctx.clip();
	if (mirror) {
		ctx.translate(g.x + g.diameter, g.y);
		ctx.scale(-1, 1);
	} else {
		ctx.translate(g.x, g.y);
	}
	ctx.drawImage(
		camera.source,
		crop.sx,
		crop.sy,
		crop.side,
		crop.side,
		0,
		0,
		g.diameter,
		g.diameter,
	);
	ctx.restore();
	ctx.beginPath();
	ctx.arc(cx, cy, radius - g.ringWidth / 2, 0, Math.PI * 2);
	ctx.lineWidth = g.ringWidth;
	ctx.strokeStyle = CAMERA_RING_COLOR;
	ctx.stroke();
};

/** A clock in a Worker, so a hidden tab does not slow it down. */
const startWorkerClock = (fps: number, onTick: () => void) => {
	const interval = Math.max(10, Math.round(1000 / fps));
	try {
		const source = `let t=setInterval(()=>postMessage(0),${interval});onmessage=()=>{clearInterval(t);close()}`;
		const url = URL.createObjectURL(
			new Blob([source], { type: "text/javascript" }),
		);
		const worker = new Worker(url);
		URL.revokeObjectURL(url);
		worker.onmessage = onTick;
		return () => {
			worker.postMessage(0);
			worker.terminate();
		};
	} catch {
		const timer = window.setInterval(onTick, interval);
		return () => window.clearInterval(timer);
	}
};

export interface CameraCompositor {
	/** The composited video track: screen plus the face circle. */
	track: MediaStreamTrack;
	stop: () => void;
}

interface ProcessorCtor {
	new (init: { track: MediaStreamTrack }): {
		readable: ReadableStream<VideoFrame>;
	};
}
interface GeneratorCtor {
	new (init: { kind: "video" }): MediaStreamTrack & {
		writable: WritableStream<VideoFrame>;
	};
}

export const createCameraCompositor = async (input: {
	screenTrack: MediaStreamTrack;
	cameraTrack: MediaStreamTrack;
	width: number;
	height: number;
	fps?: number;
	mirror?: boolean;
}): Promise<CameraCompositor | null> => {
	const fps = input.fps ?? 30;
	const mirror = input.mirror ?? true;
	// Even sizes keep the encoders happy.
	const width = Math.max(2, Math.round(input.width / 2) * 2);
	const height = Math.max(2, Math.round(input.height / 2) * 2);
	const g = globalThis as unknown as {
		MediaStreamTrackProcessor?: ProcessorCtor;
		MediaStreamTrackGenerator?: GeneratorCtor;
		OffscreenCanvas?: typeof OffscreenCanvas;
		VideoFrame?: typeof VideoFrame;
	};

	if (
		g.MediaStreamTrackProcessor &&
		g.MediaStreamTrackGenerator &&
		g.OffscreenCanvas &&
		g.VideoFrame
	) {
		const canvas = new g.OffscreenCanvas(width, height);
		const ctx = canvas.getContext("2d", { alpha: false });
		if (ctx) {
			let stopped = false;
			let screenFrame: VideoFrame | null = null;
			let cameraFrame: VideoFrame | null = null;
			const pump = async (
				track: MediaStreamTrack,
				keep: (frame: VideoFrame) => void,
			) => {
				const processor = new g.MediaStreamTrackProcessor!({ track });
				const reader = processor.readable.getReader();
				try {
					while (!stopped) {
						const { value, done } = await reader.read();
						if (done || !value) break;
						if (stopped) {
							value.close();
							break;
						}
						keep(value);
					}
				} catch {
					/* track ended */
				} finally {
					reader.cancel().catch(() => {});
				}
			};
			// Processors read clones, so the originals stay free for the
			// preview and for the "ended" listeners on the screen track.
			const screenClone = input.screenTrack.clone();
			const cameraClone = input.cameraTrack.clone();
			void pump(screenClone, (frame) => {
				screenFrame?.close();
				screenFrame = frame;
			});
			void pump(cameraClone, (frame) => {
				cameraFrame?.close();
				cameraFrame = frame;
			});
			const generator = new g.MediaStreamTrackGenerator!({ kind: "video" });
			const writer = generator.writable.getWriter();
			let writing = false;
			const startedAt = performance.now();
			const tick = () => {
				if (stopped || writing || !screenFrame) return;
				drawComposite(
					ctx,
					width,
					height,
					{
						source: screenFrame,
						width: screenFrame.displayWidth,
						height: screenFrame.displayHeight,
					},
					cameraFrame
						? {
								source: cameraFrame,
								width: cameraFrame.displayWidth,
								height: cameraFrame.displayHeight,
							}
						: null,
					mirror,
				);
				const frame = new g.VideoFrame!(canvas, {
					timestamp: Math.round((performance.now() - startedAt) * 1000),
				});
				writing = true;
				writer
					.write(frame)
					.catch(() => frame.close())
					.finally(() => {
						writing = false;
					});
			};
			const stopClock = startWorkerClock(fps, tick);
			const stop = () => {
				if (stopped) return;
				stopped = true;
				stopClock();
				writer.close().catch(() => {});
				generator.stop();
				screenClone.stop();
				cameraClone.stop();
				screenFrame?.close();
				cameraFrame?.close();
				screenFrame = null;
				cameraFrame = null;
			};
			// The generated track has no frames until the first screen frame
			// lands; wait briefly so MediaRecorder starts on a real picture.
			const deadline = performance.now() + 2000;
			while (!screenFrame && performance.now() < deadline) {
				await new Promise((resolve) => setTimeout(resolve, 30));
			}
			tick();
			return { track: generator, stop };
		}
	}

	if (typeof document === "undefined") return null;
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d", { alpha: false });
	if (!ctx || typeof canvas.captureStream !== "function") return null;
	const makeVideo = (track: MediaStreamTrack) => {
		const video = document.createElement("video");
		video.muted = true;
		video.playsInline = true;
		video.srcObject = new MediaStream([track]);
		void video.play().catch(() => {});
		return video;
	};
	const screenVideo = makeVideo(input.screenTrack);
	const cameraVideo = makeVideo(input.cameraTrack);
	const stream = canvas.captureStream(fps);
	const track = stream.getVideoTracks()[0];
	if (!track) return null;
	const stopClock = startWorkerClock(fps, () => {
		drawComposite(
			ctx,
			width,
			height,
			screenVideo.videoWidth
				? {
						source: screenVideo,
						width: screenVideo.videoWidth,
						height: screenVideo.videoHeight,
					}
				: null,
			cameraVideo.videoWidth
				? {
						source: cameraVideo,
						width: cameraVideo.videoWidth,
						height: cameraVideo.videoHeight,
					}
				: null,
			mirror,
		);
	});
	return {
		track,
		stop: () => {
			stopClock();
			track.stop();
			screenVideo.srcObject = null;
			cameraVideo.srcObject = null;
		},
	};
};
