"use client";

import * as HoverCardPrimitive from "@radix-ui/react-hover-card";

import { createContext, useContext } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";

/**
 * After animate-ui's HoverCard / PreviewLinkCard (https://github.com/imskyleen/animate-ui), without the link preview. It's
 * Radix's HoverCard with the content in `AnimatePresence`: the content is `forceMount`ed so the animation decides when it
 * leaves, and it scales from the anchor point (a Radix CSS variable).
 */

const OpenContext = createContext(false);

const POP: Transition = { type: "spring", stiffness: 400, damping: 29 };
const HIDDEN_SCALE = 0.8;

type HoverCardProps = Omit<HoverCardPrimitive.HoverCardProps, "open" | "defaultOpen" | "onOpenChange"> & {
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

const HoverCard = ({ open, onOpenChange, ...props }: HoverCardProps) => (
	<OpenContext.Provider value={open}>
		<HoverCardPrimitive.Root {...props} open={open} onOpenChange={onOpenChange} />
	</OpenContext.Provider>
);

const HoverCardTrigger = HoverCardPrimitive.Trigger;

/** Mounted by the animation, not by Radix, so it's always force-mounted. */
const HoverCardPortal = (props: HoverCardPrimitive.HoverCardPortalProps) => (
	<HoverCardPrimitive.Portal {...props} forceMount />
);

type HoverCardContentProps = HoverCardPrimitive.HoverCardContentProps & {
	/** Leave without the exit animation, for when the anchor is about to move (the card would be dragged along as it fades). */
	instantExit?: boolean;
};

const HoverCardContent = ({
	children,
	style,
	instantExit = false,
	forceMount: _forceMount,
	...props
}: HoverCardContentProps) => {
	const open = useContext(OpenContext);
	const reduceMotion = useReducedMotion();
	const hiddenScale = reduceMotion ? 1 : HIDDEN_SCALE;

	// A removed child's props are frozen, so "leave instantly" can't be a prop on it; `AnimatePresence`'s `custom` is what
	// reaches it, so the exit is a variant that reads it.
	const variants = {
		hidden: (instant: boolean) => ({
			opacity: 0,
			scale: hiddenScale,
			transition: instant ? { duration: 0 } : POP,
		}),
		shown: { opacity: 1, scale: 1, transition: POP },
	};

	return (
		<AnimatePresence custom={instantExit}>
			{open && (
				<HoverCardPrimitive.Content
					key="content"
					{...props}
					style={{ transformOrigin: "var(--radix-hover-card-content-transform-origin)", ...style }}
					forceMount
					asChild
				>
					<motion.div custom={instantExit} variants={variants} initial="hidden" animate="shown" exit="hidden">
						{children}
					</motion.div>
				</HoverCardPrimitive.Content>
			)}
		</AnimatePresence>
	);
};

const HoverCardArrow = HoverCardPrimitive.Arrow;

export { HoverCard, HoverCardTrigger, HoverCardPortal, HoverCardContent, HoverCardArrow };
