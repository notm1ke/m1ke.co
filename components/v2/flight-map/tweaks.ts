import type { FolderApi, Pane } from "tweakpane";
import { backdropParams, notifyBackdrop, resetBackdrop, type BackdropParams } from "../dialog-backdrop/store";
import { DEFAULT_PARAMS, type MapParams } from "./params";

type Host = Pane | FolderApi;

/** The tweakpane for the map: edits `params` in place and calls `onChange` so the engine rebuilds. Loaded on demand. */
export const mountTweaks = async (
	params: MapParams,
	onChange: () => void,
	extend?: (pane: Pane) => void,
): Promise<() => void> => {
	const { Pane } = await import("tweakpane");

	const pane = new Pane({ title: "flight map" });
	// Above everything, the company dialog and its backdrop included, so the pane can be played with while one is open.
	// `data-dialog-ignore` tells the dialog that clicking or typing here isn't "outside" it, so it doesn't close.
	const root = pane.element.parentElement;
	root?.style.setProperty("z-index", "9999");
	root?.style.setProperty("pointer-events", "auto");
	// with this many folders the pane is taller than the window, so it scrolls instead of running off the bottom
	root?.style.setProperty("max-height", "calc(100dvh - 16px)");
	root?.style.setProperty("overflow-y", "auto");
	root?.setAttribute("data-dialog-ignore", "");
	// on a phone it would cover the page, so it starts closed there
	pane.expanded = window.innerWidth >= 768;

	const bind = (host: Host, key: keyof MapParams, options: Record<string, unknown> = {}) =>
		host.addBinding(params, key, options).on("change", onChange);

	const number = (host: Host, key: keyof MapParams, min: number, max: number, step: number) =>
		bind(host, key, { min, max, step });

	// the company dialog's backdrop has its own settings object, shared with the dialog rather than the map
	const bindBackdrop = (host: Host, key: keyof BackdropParams, options: Record<string, unknown> = {}) =>
		host.addBinding(backdropParams, key, options).on("change", notifyBackdrop);

	const numberBackdrop = (host: Host, key: keyof BackdropParams, min: number, max: number, step: number) =>
		bindBackdrop(host, key, { min, max, step });

	const view = pane.addFolder({ title: "view", expanded: true });
	number(view, "zoom", 1, 4, 0.01);
	number(view, "centerLon", -180, 180, 0.5);
	number(view, "centerLat", -50, 80, 0.5);
	bind(view, "background");

	const mobile = pane.addFolder({ title: "mobile view (portrait)", expanded: false });
	number(mobile, "mobileZoom", 0.5, 4, 0.01);
	number(mobile, "mobileCenterLon", -180, 180, 0.5);
	number(mobile, "mobileCenterLat", -50, 80, 0.5);

	const land = pane.addFolder({ title: "land", expanded: true });
	bind(land, "landColor");
	number(land, "landAlpha", 0, 1, 0.01);
	number(land, "landDensity", 0, 1, 0.01);
	number(land, "oceanDensity", 0, 0.5, 0.005);
	number(land, "blur", 0, 6, 0.5);
	number(land, "noiseAmount", 0, 1, 0.01);
	number(land, "noiseScale", 0.2, 4, 0.01);
	number(land, "noiseSpeed", 0, 3, 0.01);

	const dither = pane.addFolder({ title: "dither", expanded: true });
	number(dither, "pixelSize", 1, 8, 1);
	bind(dither, "bayer", { options: { "2x2": 2, "4x4": 4, "8x8": 8 } });

	const planes = pane.addFolder({ title: "planes", expanded: true });
	number(planes, "planeCount", 0, 30, 1);
	number(planes, "planeSpeed", 10, 300, 1);
	number(planes, "planeScale", 1, 5, 1);
	bind(planes, "planeColor");
	number(planes, "trailLength", 0, 200, 1);

	const routes = pane.addFolder({ title: "routes", expanded: false });
	bind(routes, "arcColor");
	number(routes, "arcAlpha", 0, 0.6, 0.005);
	number(routes, "activeArcAlpha", 0, 1, 0.01);
	bind(routes, "airportColor");
	number(routes, "airportSize", 0, 8, 1);

	const overlay = pane.addFolder({ title: "content vignette", expanded: true });
	number(overlay, "scrimStrength", 0, 1, 0.01);
	number(overlay, "scrimBlur", 0, 300, 1);
	number(overlay, "scrimPad", 0, 200, 1);

	const backdrop = pane.addFolder({ title: "dialog backdrop", expanded: true });
	bindBackdrop(backdrop, "color");
	numberBackdrop(backdrop, "alpha", 0, 1, 0.01);
	numberBackdrop(backdrop, "density", 0, 1.5, 0.01);
	numberBackdrop(backdrop, "falloff", -1, 1, 0.01);
	numberBackdrop(backdrop, "pixelSize", 1, 8, 1);
	bindBackdrop(backdrop, "bayer", { options: { "2x2": 2, "4x4": 4, "8x8": 8 } });
	numberBackdrop(backdrop, "noiseAmount", 0, 1, 0.01);
	numberBackdrop(backdrop, "noiseScale", 0.2, 4, 0.01);
	numberBackdrop(backdrop, "revealDuration", 0.05, 2.5, 0.05);
	numberBackdrop(backdrop, "closeDuration", 0.05, 2.5, 0.05);
	numberBackdrop(backdrop, "revealSpread", 0, 2.5, 0.05);
	numberBackdrop(backdrop, "dim", 0, 1, 0.01);
	numberBackdrop(backdrop, "blur", 0, 24, 0.5);
	backdrop.addButton({ title: "copy backdrop params (json)" }).on("click", () => {
		void navigator.clipboard?.writeText(JSON.stringify(backdropParams, null, "\t"));
	});

	extend?.(pane);

	pane.addButton({ title: "copy params (json)" }).on("click", () => {
		void navigator.clipboard?.writeText(JSON.stringify(params, null, "\t"));
	});

	pane.addButton({ title: "reset" }).on("click", () => {
		Object.assign(params, DEFAULT_PARAMS);
		resetBackdrop();
		pane.refresh();
		onChange();
	});

	return () => pane.dispose();
};
