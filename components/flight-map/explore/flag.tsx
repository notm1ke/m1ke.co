"use client";

import { useEffect, useState } from "react";
import { FLAG_LOADERS, type FlagComponent } from "./flag-loaders";

const loaded = new Map<string, FlagComponent>();

/** A country's flag as a small glyph (`name` as `world-atlas` names it), fetched the first time it's shown. It takes up its space until then, so text beside it doesn't move. */
export const Flag: React.FC<{ name: string; className?: string }> = ({ name, className = "size-5" }) => {
	const [Component, setComponent] = useState<FlagComponent | null>(() => loaded.get(name) ?? null);
	const load = FLAG_LOADERS[name];

	useEffect(() => {
		const known = loaded.get(name);
		if (known || !load) {
			setComponent(() => known ?? null);
			return;
		}

		let live = true;
		void load().then((module) => {
			loaded.set(name, module.default);
			if (live) setComponent(() => module.default);
		});
		return () => {
			live = false;
		};
	}, [name, load]);

	if (!load) return null;
	// the empty title is deliberate: the icons' own default is a placeholder
	if (!Component) return <span aria-hidden className={`inline-block shrink-0 ${className}`} />;
	return <Component aria-hidden title="" className={`shrink-0 ${className}`} />;
};
