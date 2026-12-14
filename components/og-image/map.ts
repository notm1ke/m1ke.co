import { staticArcPath, staticLandPath, staticLayout, staticPlane } from "dither-maps/static";
import { AIRPORTS, ROUTES } from "../flight-map/data";

export const OG_SIZE = { width: 1200, height: 630 };

/** The page's own view (the world, a little north of center), at a device pixel ratio of 1. */
const layout = staticLayout(OG_SIZE.width, OG_SIZE.height);

const lonLat = (iata: string): [number, number] => [AIRPORTS[iata].lon, AIRPORTS[iata].lat];

/** The land, dithered the way the page does it, 3px per dither pixel so it still reads in a small link preview: one SVG path of runs. */
export const landPath = () => staticLandPath(layout);

/** One path per route. */
export const arcPaths = () => ROUTES.map((route) => staticArcPath(layout, lonLat(route.from), lonLat(route.to)));

/** The planes in the air: where each is flying from and to, and how far along (0 to 1) it's drawn. */
const FLIGHTS: Array<{ from: string; to: string; along: number }> = [
	{ from: "SFO", to: "BOS", along: 0.5 },
	{ from: "NRT", to: "SFO", along: 0.6 },
	{ from: "JFK", to: "WAW", along: 0.5 },
	{ from: "IST", to: "LAX", along: 0.5 },
	{ from: "YYZ", to: "NRT", along: 0.8 },
];

/** Each plane sits on its route, nose toward where it's going, with the stretch it has flown drawn stronger, as the page does. */
export const planes = () =>
	FLIGHTS.flatMap(({ from, to, along }) => staticPlane(layout, lonLat(from), lonLat(to), along) ?? []);

/** Every airport, sized by how many flights touch it. */
export const airportDots = () => {
	const flights: Record<string, number> = {};
	for (const route of ROUTES) {
		flights[route.from] = (flights[route.from] ?? 0) + route.count;
		flights[route.to] = (flights[route.to] ?? 0) + route.count;
	}

	return Object.entries(AIRPORTS).map(([iata, { lon, lat }]) => {
		const [x, y] = layout.project(lon, lat);
		return { iata, x, y, r: 2 + Math.sqrt(flights[iata] ?? 1) * 0.45 };
	});
};
