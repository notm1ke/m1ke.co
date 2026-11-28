/**
 * Settings for the company dialog's backdrop. A shared object outside React, because the dialog and the tweak pane are in
 * different parts of the tree: the pane edits it and calls `notifyBackdrop()`, and the backdrop re-reads it.
 */
export type BackdropParams = {
	color: string;
	alpha: number;
	density: number;
	/** -1 to 1: positive covers more toward the edges and less around the dialog; negative the other way */
	falloff: number;
	pixelSize: number;
	bayer: 2 | 4 | 8;
	noiseAmount: number;
	noiseScale: number;

	/** seconds to build up; the dim and blur follow */
	revealDuration: number;
	/** seconds to break down on close (the dim and blur follow); shorter, so closing doesn't drag */
	closeDuration: number;
	/** 0 builds up everywhere at once; above 0 it sweeps across the page, so some of it is covered before the rest */
	revealSpread: number;

	dim: number;
	/** in CSS pixels */
	blur: number;
};

export const DEFAULT_BACKDROP: BackdropParams = {
	color: "#4f476b",
	alpha: 0.5,
	density: 0.43,
	falloff: -0.86,
	pixelSize: 2,
	bayer: 4,
	noiseAmount: 0.93,
	noiseScale: 0.97,

	revealDuration: 0.7,
	closeDuration: 0.4,
	revealSpread: 0.9,

	dim: 0.14,
	blur: 3.5,
};

export const backdropParams: BackdropParams = { ...DEFAULT_BACKDROP };

let version = 0;
const listeners = new Set<() => void>();

export const subscribeBackdrop = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

export const getBackdropVersion = () => version;

export const notifyBackdrop = () => {
	version++;
	listeners.forEach((listener) => listener());
};

export const resetBackdrop = () => {
	Object.assign(backdropParams, DEFAULT_BACKDROP);
	notifyBackdrop();
};
