/** Settings for the map's mouse interaction. */
export type ExploreParams = {
	/** how dense a hovered or focused country is lit, 0 to 1 */
	highlight: number;
	/** how much the routes that aren't singled out fade (their alpha is multiplied by this), 0 to 1 */
	dim: number;
	glow: number;
	/** the same, while an airport or a route is focused (its routes are what the page is about then, so they can be brighter) */
	airportGlow: number;
	/** how close (css pixels) the cursor has to be to a plane to slow it and single it out */
	planeReach: number;
	/** how much the slowest plane is slowed, 0 (not at all) to 1 (stops) */
	planeSlow: number;
	/** how far (css pixels) a plane is nudged aside by the cursor */
	planeNudge: number;
	zoomSpeed: number;
	maxZoom: number;
	focusMaxZoom: number;
	airportMaxZoom: number;
	/** airports its routes go to count in framing one only within this many degrees (a far one would zoom out to the world) */
	clusterReach: number;
	/** how far past the antimeridian the view may go, in degrees */
	wrapMargin: number;
	smoothing: number;
	/** how much bigger the dither pixels are while the camera moves (1 keeps them the same): coarser is much cheaper to draw */
	motionCell: number;
	focusFill: number;
	/** zoom a place (where a job was) is shown at, relative to the default view */
	placeZoom: number;
	/** how fast the camera eases to or from a place, per second (slower than `smoothing`: it's a longer trip) */
	placeSmoothing: number;
};

export const DEFAULT_EXPLORE: ExploreParams = {
	highlight: 0.85,
	dim: 0.12,
	glow: 0.4,
	airportGlow: 0.7,
	planeReach: 90,
	planeSlow: 0.75,
	planeNudge: 5,
	zoomSpeed: 1,
	maxZoom: 40,
	focusMaxZoom: 10,
	airportMaxZoom: 5,
	clusterReach: 60,
	wrapMargin: 20,
	smoothing: 10,
	motionCell: 2,
	focusFill: 0.8,
	placeZoom: 6,
	placeSmoothing: 4,
};

export const exploreParams: ExploreParams = { ...DEFAULT_EXPLORE };
