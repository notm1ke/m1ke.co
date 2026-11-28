"use client";

// react-scan must be imported before react
import { scan } from "react-scan";
import { useEffect } from "react";

/** Highlights the components that re-render (https://github.com/aidenybai/react-scan). Development only, and it costs frames of its own, so measure performance with `?scan=0`. */
export const ReactScan: React.FC = () => {
	useEffect(() => {
		scan({ enabled: true });
	}, []);

	return null;
};
