"use client";

import { AnimatePresence, motion } from "motion/react";
import { FlightsPanel } from "./panel";
import { useFocus } from "./store";

/** The page's own content, or the flights where the map is focused. Wrapping content in this is the only way the page knows about the interaction. */
export const ExploreSwap: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const focus = useFocus();
	const key = !focus
		? "page"
		: focus.kind === "country"
			? `c-${focus.name}`
			: focus.kind === "airport"
				? `a-${focus.iata}`
				: `r-${focus.route}`;

	return (
		<AnimatePresence mode="wait" initial={false}>
			<motion.div
				key={key}
				className="flex flex-col gap-8"
				initial={{ opacity: 0, y: 4 }}
				animate={{ opacity: 1, y: 0 }}
				exit={{ opacity: 0 }}
				transition={{ duration: 0.18 }}
			>
				{focus ? <FlightsPanel focus={focus} /> : children}
			</motion.div>
		</AnimatePresence>
	);
};
