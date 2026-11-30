"use client";

import { animate, motion, usePresence, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { hexToRgb } from "../flight-map/color";
import { bayerMatrix } from "../flight-map/layers/dither";
import { placeAnchor } from "../flight-map/explore/place";
import { buildNoise, NOISE_SIZE } from "../flight-map/layers/tone";
import { backdropParams as params } from "./store";

let sharedNoise: Float32Array | null = null;

/** The window kept clear for the map's marker (where a job was): fully clear inside the inner radius, fully covered past the outer, in CSS pixels. */
const WINDOW = { inner: 130, outer: 280 };

const smooth = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return x * x * (3 - 2 * x);
};

/**
 * The dithered cover behind the company dialog. The page's text isn't pixels, so it can't be re-dithered; instead an ordered
 * dither of a "how much to cover" tone (denser toward the edges, broken up by noise) is laid over it. It enters and
 * leaves by dithering, not fading: `progress` scales every pixel's tone, so pixels turn on in Bayer order, optionally
 * sweeping across the page (`revealSpread`).
 */
export const DitherBackdrop: React.FC = () => {
	const reduceMotion = useReducedMotion();
	const [isPresent, safeToRemove] = usePresence();

	const [anchor, setAnchor] = useState(() => placeAnchor(window.innerWidth, window.innerHeight));
	useEffect(() => {
		const onResize = () => setAnchor(placeAnchor(window.innerWidth, window.innerHeight));
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);

	const canvasRef = useRef<HTMLCanvasElement>(null);
	const progress = useRef(0);
	const draw = useRef<(() => void) | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d")!;
		const noise = (sharedNoise ??= buildNoise());
		const matrix = bayerMatrix(params.bayer);
		const n = params.bayer;
		const levels = n * n;
		const [r, g, b] = hexToRgb(params.color);
		const alpha = Math.round(params.alpha * 255);

		let cols = 0;
		let rows = 0;
		let image: ImageData;
		let base = new Float32Array(0);
		/** where in the reveal's sweep each pixel is: 0 comes in first, 1 last */
		let order = new Float32Array(0);

		const setup = () => {
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const cell = Math.max(1, Math.round(params.pixelSize * dpr));
			cols = Math.ceil((window.innerWidth * dpr) / cell);
			rows = Math.ceil((window.innerHeight * dpr) / cell);

			canvas.width = cols;
			canvas.height = rows;
			canvas.style.width = `${(cols * cell) / dpr}px`;
			canvas.style.height = `${(rows * cell) / dpr}px`;
			image = ctx.createImageData(cols, rows);

			const hole = placeAnchor(window.innerWidth, window.innerHeight);
			base = new Float32Array(cols * rows);
			order = new Float32Array(cols * rows);
			for (let y = 0; y < rows; y++) {
				const dy = ((y + 0.5) / rows) * 2 - 1;
				for (let x = 0; x < cols; x++) {
					const dx = ((x + 0.5) / cols) * 2 - 1;
					const distance = Math.hypot(dx, dy) / Math.SQRT2;
					const clear = hole
						? smooth(
								(Math.hypot(((x + 0.5) * cell) / dpr - hole.x, ((y + 0.5) * cell) / dpr - hole.y) - WINDOW.inner) /
									(WINDOW.outer - WINDOW.inner),
							)
						: 1;
					base[y * cols + x] = params.density * (1 + params.falloff * (2 * distance - 1)) * clear;
					order[y * cols + x] = distance;
				}
			}
		};

		const render = () => {
			const data = image.data;
			const step = 0.35 * params.noiseScale;
			const spread = params.revealSpread;
			const p = progress.current;

			for (let y = 0; y < rows; y++) {
				const ny = Math.floor(y * step) & (NOISE_SIZE - 1);
				for (let x = 0; x < cols; x++) {
					const i = y * cols + x;
					const nx = Math.floor(x * step) & (NOISE_SIZE - 1);

					// pixels first in the sweep run ahead of the progress and the last lag, and every pixel is at 0 and 1 exactly when the progress is
					const reveal = Math.min(1, Math.max(0, p * (1 + spread) - spread * order[i]));

					const tone =
						base[i] * (1 + params.noiseAmount * (noise[ny * NOISE_SIZE + nx] - 0.5) * 2) * reveal;

					const threshold = (matrix[(y % n) * n + (x % n)] + 0.5) / levels;
					const o = i * 4;
					data[o] = r;
					data[o + 1] = g;
					data[o + 2] = b;
					data[o + 3] = tone > threshold ? alpha : 0;
				}
			}

			ctx.putImageData(image, 0, 0);
		};

		const onResize = () => {
			setup();
			render();
		};

		setup();
		render();
		draw.current = render;
		window.addEventListener("resize", onResize);

		return () => {
			window.removeEventListener("resize", onResize);
			draw.current = null;
		};
	}, []);

	// The reveal: progress runs up on open and down on close, which stays mounted (`usePresence`) until the dither has broken down.
	useEffect(() => {
		const target = isPresent ? 1 : 0;
		const seconds = reduceMotion ? 0 : isPresent ? params.revealDuration : params.closeDuration;

		const controls = animate(progress.current, target, {
			duration: seconds,
			// out is linear: the middle of the page is covered early in the sweep, so an ease-in would look stuck at first
			ease: isPresent ? "easeOut" : "linear",
			onUpdate: (value) => {
				progress.current = value;
				draw.current?.();
			},
			onComplete: () => {
				progress.current = target;
				draw.current?.();
				if (!isPresent) safeToRemove?.();
			},
		});

		return () => controls.stop();
		// the duration is read when the animation starts; changing it mid-reveal waits for the next one
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isPresent, reduceMotion]);

	// Nothing here may fade its parent: a `backdrop-filter` only sees up to the nearest ancestor with opacity below 1, so a
	// blur inside a fading wrapper would pop in at the end. The blur layer animates its own radius and tint instead.
	const fade = { duration: reduceMotion ? 0 : params.revealDuration };
	const fadeOut = { duration: reduceMotion ? 0 : params.closeDuration };
	// the blur and dim leave the same window clear, or the marker would sit under a smear
	const clearWindow = anchor
		? `radial-gradient(circle at ${anchor.x}px ${anchor.y}px, transparent ${WINDOW.inner}px, #000 ${WINDOW.outer}px)`
		: undefined;
	const off = { backdropFilter: "blur(0px)", WebkitBackdropFilter: "blur(0px)", backgroundColor: "rgba(0, 0, 0, 0)" };
	const on = {
		backdropFilter: `blur(${params.blur}px)`,
		WebkitBackdropFilter: `blur(${params.blur}px)`,
		backgroundColor: `rgba(0, 0, 0, ${params.dim})`,
	};

	return (
		<div className="fixed inset-0 z-50">
			<motion.div
				className="absolute inset-0"
				style={{ maskImage: clearWindow, WebkitMaskImage: clearWindow }}
				initial={off}
				animate={on}
				exit={{ ...off, transition: fadeOut }}
				transition={fade}
			/>
			<canvas ref={canvasRef} className="absolute top-0 left-0" style={{ imageRendering: "pixelated" }} />
		</div>
	);
};
