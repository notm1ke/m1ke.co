/** Everything the map can be tuned with: one flat object, so tweakpane binds straight to it and "copy params" dumps it as JSON to paste back as defaults. */
export type MapParams = {
	// view: the world is fitted to cover the box, then zoomed and re-centered
	zoom: number;
	centerLon: number;
	centerLat: number;
	background: string;

	// the same, for a portrait screen (a phone): it shows the US instead of the whole world
	mobileZoom: number;
	mobileCenterLon: number;
	mobileCenterLat: number;

	landColor: string;
	landAlpha: number;
	landDensity: number;
	oceanDensity: number;
	/** how soft the coastline is, in dither pixels */
	blur: number;
	noiseAmount: number;
	noiseScale: number;
	/** how fast the pattern drifts, 0 freezes it */
	noiseSpeed: number;

	/** size of one dither pixel, in CSS pixels */
	pixelSize: number;
	bayer: 2 | 4 | 8;
	planeCount: number;
	/** how fast a plane crosses the screen, in pixels per second */
	planeSpeed: number;
	/** CSS pixels per pixel of the plane sprite */
	planeScale: number;
	planeColor: string;
	/** length of the pixel trail behind a plane, in CSS pixels */
	trailLength: number;
	arcColor: string;
	arcAlpha: number;
	/** the route a plane is flying (the part behind it is drawn at full strength) */
	activeArcAlpha: number;
	airportColor: string;
	airportSize: number;

	// a soft darkening of the map from the top left corner out past the text, so the text stands out
	scrimStrength: number;
	/** how soft its far edges are, in CSS pixels */
	scrimBlur: number;
	/** how far it extends past the right and bottom of the text before it starts to fade, in CSS pixels */
	scrimPad: number;
};

export const DEFAULT_PARAMS: MapParams = {
	zoom: 1,
	centerLon: 0,
	centerLat: 41,
	background: "#000000",

	mobileZoom: 1.35,
	mobileCenterLon: -97,
	mobileCenterLat: 50,

	landColor: "#b19eef",
	landAlpha: 0.55,
	landDensity: 0.68,
	oceanDensity: 0.07,
	blur: 1.5,
	noiseAmount: 0.55,
	noiseScale: 1,
	noiseSpeed: 0.35,

	pixelSize: 1,
	bayer: 2,

	planeCount: 6,
	planeSpeed: 70,
	planeScale: 2,
	planeColor: "#f3eeff",
	trailLength: 60,
	arcColor: "#b19eef",
	arcAlpha: 0.1,
	activeArcAlpha: 0.55,
	airportColor: "#d8ccff",
	airportSize: 3,

	scrimStrength: 0.65,
	scrimBlur: 237,
	scrimPad: 92,
};
