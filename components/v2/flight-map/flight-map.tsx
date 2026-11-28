"use client";

import { useEffect, useRef } from "react";
import { MapEngine } from "./engine";
import { DEFAULT_PARAMS, type MapParams } from "./params";

export type FlightMapProps = {
	tweak?: boolean;
	/** draw the dither on the GPU (WebGL 2); `false` forces the CPU version */
	gpu?: boolean;
	/** mouse interaction: hover and click the map, drag to pan, scroll to zoom (fine pointers on a wide screen only) */
	explore?: boolean;
	/** CSS selector for the content the map darkens behind (a soft vignette); matching elements are tracked as they resize */
	scrimSelector?: string;
};

/** The world as a background that planes fly across along `data/routes.json`. It fills its parent, takes no pointer events itself, and listens to the cursor on the whole window. */
export const FlightMap: React.FC<FlightMapProps> = ({
	tweak = false,
	explore = false,
	gpu = true,
	scrimSelector = "[data-map-scrim]",
}) => {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const engineRef = useRef<MapEngine | null>(null);

	const paramsRef = useRef<MapParams>({ ...DEFAULT_PARAMS });

	useEffect(() => {
		const container = containerRef.current;
		const canvas = canvasRef.current;
		if (!container || !canvas) return;

		const engine = new MapEngine(canvas, paramsRef.current, gpu);
		engineRef.current = engine;

		let frame = 0;
		const loop = (now: number) => {
			engine.frame(now);
			frame = requestAnimationFrame(loop);
		};

		const play = () => {
			if (!frame) frame = requestAnimationFrame(loop);
		};
		const pause = () => {
			cancelAnimationFrame(frame);
			frame = 0;
		};

		// when nothing is animating, a change has to draw itself
		const refresh = () => {
			engine.invalidate();
			if (engine.isFrozen) engine.render();
		};

		const resize = () => {
			const { width, height } = container.getBoundingClientRect();
			if (width === 0 || height === 0) return;

			engine.resize(width, height, Math.min(window.devicePixelRatio || 1, 2));
			if (engine.isFrozen) engine.render();
		};

		const observer = new ResizeObserver(resize);
		observer.observe(container);
		resize();

		const measureScrim = () => {
			const origin = container.getBoundingClientRect();
			engine.setScrimRects(
				[...document.querySelectorAll(scrimSelector)].map((element) => {
					const rect = element.getBoundingClientRect();
					return { x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height };
				}),
			);
			if (engine.isFrozen) engine.render();
		};

		const scrimObserver = new ResizeObserver(measureScrim);
		scrimObserver.observe(container);
		document.querySelectorAll(scrimSelector).forEach((element) => scrimObserver.observe(element));
		measureScrim();

		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		const applyMotion = () => {
			engine.setFrozen(reduced.matches);
			if (reduced.matches) {
				pause();
				engine.render();
			} else {
				play();
			}
		};
		applyMotion();
		reduced.addEventListener("change", applyMotion);

		const move = (event: PointerEvent) => {
			if (event.pointerType === "touch") return;

			const rect = canvas.getBoundingClientRect();
			engine.pointer.x = event.clientX - rect.left;
			engine.pointer.y = event.clientY - rect.top;
			engine.pointer.target = 1;
		};
		const leave = () => {
			engine.pointer.target = 0;
		};

		window.addEventListener("pointermove", move);
		window.addEventListener("blur", leave);
		document.documentElement.addEventListener("pointerleave", leave);

		let disposed = false;
		let unmountTweaks: (() => void) | undefined;
		let unmountExplore: (() => void) | undefined;

		if (explore) {
			Promise.all([import("./explore/explore"), import("./explore/params")]).then(([{ Explore }, { exploreParams }]) => {
				if (disposed) return;
				const layer = new Explore(engine, container, exploreParams);
				layer.attach();
				unmountExplore = () => layer.dispose();
			});
		}

		if (tweak) {
			const extend = explore ? import("./explore/tweaks").then((m) => m.mountExploreTweaks) : Promise.resolve(undefined);
			Promise.all([import("./tweaks"), extend])
				.then(([{ mountTweaks }, add]) => mountTweaks(paramsRef.current, refresh, add))
				.then((dispose) => {
					if (disposed) dispose();
					else unmountTweaks = dispose;
				});
		}

		return () => {
			disposed = true;
			unmountExplore?.();
			unmountTweaks?.();
			pause();
			observer.disconnect();
			scrimObserver.disconnect();
			reduced.removeEventListener("change", applyMotion);
			window.removeEventListener("pointermove", move);
			window.removeEventListener("blur", leave);
			document.documentElement.removeEventListener("pointerleave", leave);
			engine.dispose();
			engineRef.current = null;
		};
	}, [tweak, explore, gpu, scrimSelector]);

	return (
		<div
			ref={containerRef}
			aria-hidden
			className="pointer-events-none absolute inset-0 overflow-hidden"
		>
			<canvas ref={canvasRef} className="block h-full w-full" />
		</div>
	);
};
