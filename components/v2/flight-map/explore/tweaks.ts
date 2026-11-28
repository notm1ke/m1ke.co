import type { Pane } from "tweakpane";
import { DEFAULT_EXPLORE, exploreParams, type ExploreParams } from "./params";

/** The pane's folder for the mouse interaction; it edits `exploreParams` in place. */
export const mountExploreTweaks = (pane: Pane) => {
	const folder = pane.addFolder({ title: "mouse interaction", expanded: true });

	const number = (key: keyof ExploreParams, min: number, max: number, step: number) =>
		folder.addBinding(exploreParams, key, { min, max, step });

	number("highlight", 0, 1, 0.01);
	number("dim", 0, 1, 0.01);
	number("glow", 0, 1, 0.01);
	number("airportGlow", 0, 1, 0.01);
	number("planeReach", 10, 300, 1);
	number("planeSlow", 0, 1, 0.01);
	number("planeNudge", 0, 20, 0.5);
	number("zoomSpeed", 0.2, 4, 0.05);
	number("maxZoom", 2, 80, 1);
	number("focusMaxZoom", 2, 40, 1);
	number("airportMaxZoom", 2, 20, 0.5);
	number("clusterReach", 10, 180, 1);
	number("wrapMargin", 0, 90, 1);
	number("smoothing", 2, 30, 0.5);
	number("motionCell", 1, 4, 1);
	number("focusFill", 0.3, 1, 0.01);

	folder.addButton({ title: "reset mouse interaction" }).on("click", () => {
		Object.assign(exploreParams, DEFAULT_EXPLORE);
		folder.refresh();
	});
};
