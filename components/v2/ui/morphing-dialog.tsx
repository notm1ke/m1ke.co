"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";

import { X } from "lucide-react";
import { createContext, forwardRef, useContext, useId, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion, MotionConfig, type HTMLMotionProps, type Transition } from "motion/react";

/**
 * A dialog that opens out of its trigger: the trigger and the box share a `layoutId`, so motion morphs one into the other.
 * Radix handles focus, Escape, outside clicks and scroll lock; its content is `forceMount`ed and `AnimatePresence`
 * decides when it leaves, so the exit plays.
 */

const SPRING: Transition = { type: "spring", stiffness: 300, damping: 32, mass: 0.9 };

type MorphingDialogContextValue = { open: boolean; layoutId: string };

const MorphingDialogContext = createContext<MorphingDialogContextValue | null>(null);

const useMorphingDialog = () => {
	const context = useContext(MorphingDialogContext);
	if (!context) throw new Error("Morphing dialog parts must be inside <MorphingDialog>");
	return context;
};

type MorphingDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Modal traps focus and locks scroll; turn it off only when something outside (the tweak pane) must stay usable. */
	modal?: boolean;
	children: React.ReactNode;
};

const MorphingDialog = ({ open, onOpenChange, modal = true, children }: MorphingDialogProps) => {
	const id = useId();

	return (
		<MorphingDialogContext.Provider value={{ open, layoutId: `morphing-dialog-${id}` }}>
			{/* reduced motion keeps the fades and drops the movement */}
			<MotionConfig reducedMotion="user" transition={SPRING}>
				<DialogPrimitive.Root
					modal={modal}
					open={open}
					onOpenChange={onOpenChange}
				>
					{children}
				</DialogPrimitive.Root>
			</MotionConfig>
		</MorphingDialogContext.Provider>
	);
};

/** The thing that opens it. Forwards everything it's given, so it can sit inside another trigger (a hover card's). */
const MorphingDialogTrigger = forwardRef<HTMLButtonElement, HTMLMotionProps<"button">>(
	function MorphingDialogTrigger({ style, ...props }, ref) {
		const { layoutId, open } = useMorphingDialog();

		// Motion scales this element up with the morph, which would stretch its text, so the text is hidden from the
		// moment the dialog opens until the box lands on close.
		const [hidden, setHidden] = useState(false);
		useLayoutEffect(() => {
			if (open) {
				setHidden(true);
				return;
			}

			const timer = setTimeout(() => setHidden(false), 350);
			return () => clearTimeout(timer);
		}, [open]);

		return (
			<DialogPrimitive.Trigger asChild>
				<motion.button
					ref={ref}
					type="button"
					layoutId={layoutId}
					// a layout animation needs a box, and a number radius is one motion can keep from stretching
					style={{
						display: "inline-block",
						borderRadius: 4,
						// instant on the way out, and left to the element's own transition (if any) on the way back
						...(hidden ? { color: "transparent", textDecorationColor: "transparent", transition: "none" } : null),
						...style,
					}}
					{...props}
				/>
			</DialogPrimitive.Trigger>
		);
	},
);

type MorphingDialogContentProps = {
	className?: string;
	/** Rendered in the dialog's portal; responsible for its own exit (see `DitherBackdrop`). */
	backdrop: React.ReactNode;
	/** Clicks, focus and Escape on anything matching this don't count as outside the dialog (the tweak pane). */
	ignoreSelector?: string;
	children: React.ReactNode;
};

const matches = (target: EventTarget | null, selector: string) =>
	target instanceof Element && Boolean(target.closest(selector));

const MorphingDialogContent = ({
	className,
	backdrop,
	ignoreSelector = "[data-dialog-ignore]",
	children,
}: MorphingDialogContentProps) => {
	const { open, layoutId } = useMorphingDialog();

	return (
		<AnimatePresence>
			{open && (
				<DialogPrimitive.Portal key="portal" forceMount>
					{/* Radix's overlay only exists when modal, so the backdrop is rendered here; clicks on it still close the dialog */}
					{backdrop}

					{/* centers the box but lets clicks through, so a click outside it reaches the overlay and closes it */}
					<div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
						<DialogPrimitive.Content
							asChild
							forceMount
							aria-describedby={undefined}
							// Radix would focus the first tabbable thing that isn't a link, which scrolls the dialog to it and
							// can open a hover card inside; the box itself is enough to keep focus in the dialog.
							onOpenAutoFocus={(event) => {
								event.preventDefault();
								(event.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
							}}
							onInteractOutside={(event) => {
								if (matches(event.target, ignoreSelector)) event.preventDefault();
							}}
							onEscapeKeyDown={(event) => {
								// Escape while typing in the pane shouldn't close the dialog behind it
								if (matches(event.target, ignoreSelector)) event.preventDefault();
							}}
						>
							<motion.div
								layoutId={layoutId}
								className={`pointer-events-auto ${className ?? ""}`}
								style={{ borderRadius: 14 }}
							>
								{/* the box is what morphs; what's inside waits until it's most of the way there, so it never stretches */}
								<motion.div
									className="flex min-h-0 flex-1 flex-col"
									initial={{ opacity: 0 }}
									animate={{ opacity: 1, transition: { delay: 0.12, duration: 0.2 } }}
									exit={{ opacity: 0, transition: { duration: 0.08 } }}
								>
									{children}
								</motion.div>
							</motion.div>
						</DialogPrimitive.Content>
					</div>
				</DialogPrimitive.Portal>
			)}
		</AnimatePresence>
	);
};

const MorphingDialogTitle = DialogPrimitive.Title;

const MorphingDialogClose = () => (
	<DialogPrimitive.Close
		aria-label="Close"
		className="absolute top-3 right-3 rounded-md p-1.5 text-gray-400 transition-colors hover:text-white focus-visible:text-white focus-visible:outline-none"
	>
		<X className="size-4" />
	</DialogPrimitive.Close>
);

export {
	MorphingDialog,
	MorphingDialogTrigger,
	MorphingDialogContent,
	MorphingDialogTitle,
	MorphingDialogClose,
};
