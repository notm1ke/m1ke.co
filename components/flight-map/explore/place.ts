/** A place the page is pointing at (where a job was): the map flies to it and marks it. Outside React for the same reason as the focus store. */
export type Place = { lon: number; lat: number; label: string };

let place: Place | null = null;
const listeners = new Set<(next: Place | null) => void>();

export const getPlace = () => place;

export const setPlace = (next: Place | null) => {
	if (place === next) return;
	place = next;
	listeners.forEach((listener) => listener(next));
};

export const subscribePlace = (listener: (next: Place | null) => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

/** The dialog's width when it can't be measured (`max-w-2xl`). */
const DIALOG_WIDTH = 672;
/** Narrower than this and a place beside the dialog is too cramped to be worth flying to. */
const MIN_GUTTER = 140;

/**
 * Where a place lands on screen: the middle of the strip right of the dialog, which covers the middle of the page. `null` when the
 * map isn't interactive here (a touch screen or a portrait one) or the strip is too narrow, so nothing flies and nothing is cleared.
 */
export const placeAnchor = (width: number, height: number): { x: number; y: number } | null => {
	if (typeof window === "undefined") return null;
	if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || width / height < 0.9) return null;

	const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
	const half = (dialog?.offsetWidth ?? Math.min(DIALOG_WIDTH, width - 32)) / 2;
	const left = width / 2 + half;
	if (width - left < MIN_GUTTER) return null;

	return { x: (left + width) / 2, y: height / 2 };
};
