import { useSyncExternalStore } from "react";

/** What the map is focused on. Outside React because the map (which sets it) and the page's content (which swaps to a list of flights) are in different parts of the tree. */
export type Focus =
	| { kind: "country"; name: string }
	| { kind: "airport"; iata: string }
	| { kind: "route"; route: number };

let focus: Focus | null = null;
const listeners = new Set<(next: Focus | null, previous: Focus | null) => void>();

export const getFocus = () => focus;

const sameFocus = (a: Focus, b: Focus) => JSON.stringify(a) === JSON.stringify(b);

/** Where "back" goes: what was focused before, newest last. Going back to the world (nothing focused) starts it over. */
const history: Focus[] = [];
const HISTORY_LIMIT = 20;

export const canGoBack = () => history.length > 0;

const commit = (next: Focus | null) => {
	const previous = focus;
	if (previous === next) return;

	focus = next;
	listeners.forEach((listener) => listener(next, previous));
};

export const setFocus = (next: Focus | null) => {
	const previous = focus;
	if (previous === next) return;

	if (!next) history.length = 0;
	else if (previous && !sameFocus(previous, next)) {
		history.push(previous);
		if (history.length > HISTORY_LIMIT) history.shift();
	}

	commit(next);
};

/** To what was focused before this, or to the world if there's nothing before it. */
export const goBack = () => commit(history.pop() ?? null);

export const clearFocus = () => setFocus(null);

export const subscribeFocus = (listener: (next: Focus | null, previous: Focus | null) => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

/** A route the page is pointing at without having focused it (a hovered list row): the map lights its arc. */
let preview: number | null = null;
const previewListeners = new Set<() => void>();

export const getPreview = () => preview;

export const setPreview = (route: number | null) => {
	if (preview === route) return;
	preview = route;
	previewListeners.forEach((listener) => listener());
};

export const subscribePreview = (listener: () => void) => {
	previewListeners.add(listener);
	return () => {
		previewListeners.delete(listener);
	};
};

export const useFocus = () =>
	useSyncExternalStore(
		(onChange) => subscribeFocus(onChange),
		getFocus,
		() => null,
	);
