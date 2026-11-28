"use client";

import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";

import { createContext, forwardRef, useCallback, useContext, useEffect, useRef, useState } from "react";
import { css } from "~/util";
import { useTouchPrimary } from "./use-touch-primary";

/**
 * Borrowed from skywatch (apps/web/components/ui/scroll-area.tsx): fades the top and bottom edges where there's more to
 * scroll to, and uses the browser's own scrolling on touch screens. Changes: `css` for `cn`, a purple scrollbar, vertical
 * only. Give it a bounded height.
 */

const ScrollAreaContext = createContext<boolean>(false);

type Mask = { top: boolean; bottom: boolean };

const MASK_HEIGHT = 30;

const ScrollArea = forwardRef<
	React.ComponentRef<typeof ScrollAreaPrimitive.Root>,
	React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> & {
		viewportClassName?: string;
		/** classes for the fade; its color comes from `from-*` (it fades from that to transparent) */
		maskClassName?: string;
	}
>(({ className, children, scrollHideDelay = 0, viewportClassName, maskClassName, ...props }, ref) => {
	const [showMask, setShowMask] = useState<Mask>({ top: false, bottom: false });
	const viewportRef = useRef<HTMLDivElement>(null);
	const isTouch = useTouchPrimary();

	const checkScrollability = useCallback(() => {
		const element = viewportRef.current;
		if (!element) return;

		const { scrollTop, scrollHeight, clientHeight } = element;
		setShowMask({ top: scrollTop > 0, bottom: scrollTop + clientHeight < scrollHeight - 1 });
	}, []);

	useEffect(() => {
		const element = viewportRef.current;
		if (!element) return;

		const controller = new AbortController();
		const { signal } = controller;

		const resizeObserver = new ResizeObserver(checkScrollability);
		resizeObserver.observe(element);

		element.addEventListener("scroll", checkScrollability, { signal });
		window.addEventListener("resize", checkScrollability, { signal });

		checkScrollability();

		return () => {
			controller.abort();
			resizeObserver.disconnect();
		};
	}, [checkScrollability, isTouch]);

	const contentRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const contentElement = contentRef.current;
		if (!contentElement) return;

		const resizeObserver = new ResizeObserver(checkScrollability);
		resizeObserver.observe(contentElement);

		return () => resizeObserver.disconnect();
	}, [checkScrollability]);

	return (
		<ScrollAreaContext.Provider value={isTouch}>
			{isTouch ? (
				<div
					ref={ref}
					role="group"
					data-slot="scroll-area"
					aria-roledescription="scroll area"
					className={css("relative min-h-0 overflow-hidden", className)}
					{...props}
				>
					<div
						ref={viewportRef}
						data-slot="scroll-area-viewport"
						className={css("size-full overflow-auto rounded-[inherit]", viewportClassName)}
						tabIndex={0}
					>
						<div ref={contentRef}>{children}</div>
					</div>

					<ScrollMask showMask={showMask} className={maskClassName} />
				</div>
			) : (
				<ScrollAreaPrimitive.Root
					ref={ref}
					data-slot="scroll-area"
					scrollHideDelay={scrollHideDelay}
					className={css("relative min-h-0 overflow-hidden", className)}
					{...props}
				>
					<ScrollAreaPrimitive.Viewport
						ref={viewportRef}
						data-slot="scroll-area-viewport"
						className={css("size-full rounded-[inherit]", viewportClassName)}
					>
						<div ref={contentRef}>{children}</div>
					</ScrollAreaPrimitive.Viewport>

					<ScrollMask showMask={showMask} className={maskClassName} />
					<ScrollBar />
				</ScrollAreaPrimitive.Root>
			)}
		</ScrollAreaContext.Provider>
	);
});

ScrollArea.displayName = ScrollAreaPrimitive.Root.displayName;

const ScrollBar = () => {
	const isTouch = useContext(ScrollAreaContext);

	if (isTouch) return null;

	return (
		<ScrollAreaPrimitive.ScrollAreaScrollbar
			orientation="vertical"
			data-slot="scroll-area-scrollbar"
			className="data-[state=visible]:fade-in-0 data-[state=hidden]:fade-out-0 data-[state=visible]:animate-in data-[state=hidden]:animate-out flex h-full w-2.5 touch-none border-l border-l-transparent p-px transition-[colors] duration-150 select-none"
		>
			<ScrollAreaPrimitive.ScrollAreaThumb
				data-slot="scroll-area-thumb"
				className="relative my-1 flex-1 origin-center rounded-full bg-purple-400/25 transition-[scale,background-color] hover:bg-purple-400/45 active:scale-y-95"
			/>
		</ScrollAreaPrimitive.ScrollAreaScrollbar>
	);
};

const ScrollMask = ({ showMask, className }: { showMask: Mask; className?: string }) => (
	<div
		aria-hidden="true"
		style={
			{
				"--top-fade-height": showMask.top ? `${MASK_HEIGHT}px` : "0px",
				"--bottom-fade-height": showMask.bottom ? `${MASK_HEIGHT}px` : "0px",
			} as React.CSSProperties
		}
		className={css(
			"pointer-events-none absolute inset-0",
			"before:absolute before:inset-x-0 before:top-0 before:transition-[height,opacity] before:duration-300 before:content-['']",
			"after:absolute after:inset-x-0 after:bottom-0 after:transition-[height,opacity] after:duration-300 after:content-['']",
			"before:h-(--top-fade-height) after:h-(--bottom-fade-height)",
			showMask.top ? "before:opacity-100" : "before:opacity-0",
			showMask.bottom ? "after:opacity-100" : "after:opacity-0",
			"before:from-background before:bg-gradient-to-b before:to-transparent",
			"after:from-background after:bg-gradient-to-t after:to-transparent",
			className,
		)}
	/>
);

export { ScrollArea };
