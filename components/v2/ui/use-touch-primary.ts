import { useEffect, useState } from "react";

/**
 * True when the main way of pointing is a finger (a phone or tablet), so scrollable things can use the browser's own
 * scrolling there. Borrowed from skywatch (apps/web/hooks/use-has-primary-touch.ts).
 */
export function useTouchPrimary() {
	const [isTouchPrimary, setIsTouchPrimary] = useState(false);

	useEffect(() => {
		if (typeof window === "undefined") return;

		const controller = new AbortController();
		const { signal } = controller;

		const handleTouch = () => {
			const hasTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
			const prefersTouch = window.matchMedia("(pointer: coarse)").matches;
			setIsTouchPrimary(hasTouch && prefersTouch);
		};

		const mq = window.matchMedia("(pointer: coarse)");
		mq.addEventListener("change", handleTouch, { signal });
		window.addEventListener("pointerdown", handleTouch, { signal });

		handleTouch();

		return () => controller.abort();
	}, []);

	return isTouchPrimary;
}
