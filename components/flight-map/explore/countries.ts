import { geoArea, geoBounds, geoContains } from "d3-geo";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countries110 from "world-atlas/countries-110m.json";
import { AIRPORTS } from "../data";
import { airportsOfCountry } from "./info";

type Shape = Feature<Polygon | MultiPolygon, { name?: string }>;

export type Country = {
	name: string;
	shape: Shape;
	/** [[west, south], [east, north]]; a country over the antimeridian has west > east */
	bounds: [[number, number], [number, number]];
	wraps: boolean;
};

/** `boundsOf` lets a finer set reuse the bounds already worked out for the coarse one (working them out is slow). */
const build = (topology: unknown, boundsOf?: (name: string) => Country["bounds"] | undefined): Country[] => {
	const t = topology as Topology<{ countries: GeometryCollection<{ name?: string }> }>;
	const shapes = feature(t, t.objects.countries).features as unknown as Shape[];

	return shapes
		.filter((shape) => shape.properties?.name)
		.map((shape) => {
			const name = shape.properties.name!;
			const known = boundsOf?.(name);
			// a little room, since the finer outline has bits (islands) the coarse one doesn't
			const bounds: Country["bounds"] = known
				? [[known[0][0] - 0.5, known[0][1] - 0.5], [known[1][0] + 0.5, known[1][1] + 0.5]]
				: (geoBounds(shape) as Country["bounds"]);
			return { name, shape, bounds, wraps: bounds[0][0] > bounds[1][0] };
		});
};

const COARSE = build(countries110);
const COARSE_BOUNDS = new Map(COARSE.map((c) => [c.name, c.bounds]));
let fine: Country[] | null = null;
const fineByName = new Map<string, Country>();

export const setCountryDetail = (topology: unknown) => {
	fine = build(topology, (name) => COARSE_BOUNDS.get(name));
	fineByName.clear();
	for (const country of fine) fineByName.set(country.name, country);
};

export const hasCountryDetail = () => fine !== null;

export const shapeOf = (name: string, detailed: boolean): Shape | undefined =>
	(detailed ? fineByName.get(name) : undefined)?.shape ?? COARSE.find((c) => c.name === name)?.shape;

let last: Country | null = null;

/** The country at a longitude and latitude, if it's land: a bounding box test, then the exact one on what's left. */
export const countryAt = (lon: number, lat: number, detailed: boolean): Country | null => {
	const list = detailed && fine ? fine : COARSE;
	const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;

	const hit = (country: Country) => {
		const [[w, s], [e, n]] = country.bounds;
		if (lat < s || lat > n) return false;
		if (country.wraps ? wrapped < w && wrapped > e : wrapped < w || wrapped > e) return false;
		return geoContains(country.shape, [wrapped, lat]);
	};

	if (last && list.includes(last) && hit(last)) return last;

	for (const country of list) {
		if (hit(country)) return (last = country);
	}

	return null;
};

/**
 * Where to point the camera to frame a country: its biggest piece (so the US isn't framed with Alaska and the Aleutians,
 * or France with Guiana) together with its airports, as [[west, south], [east, north]] with east above west.
 */
export const focusBoundsOf = (name: string): [[number, number], [number, number]] | null => {
	const country = COARSE.find((c) => c.name === name);
	if (!country) return null;

	const geometry = country.shape.geometry;
	const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

	let biggest = polygons[0];
	let area = -1;
	for (const coordinates of polygons) {
		const a = geoArea({ type: "Polygon", coordinates });
		if (a > area) {
			area = a;
			biggest = coordinates;
		}
	}

	const [[w, s], [e0, n]] = geoBounds({ type: "Polygon", coordinates: biggest });
	let east = e0 < w ? e0 + 360 : e0;
	let west = w;
	let south = s;
	let north = n;

	// airports outside that piece (an island) pull the frame over to them, in the same unwrapped longitude
	const middle = (west + east) / 2;
	for (const iata of airportsOfCountry(name)) {
		const { lon, lat } = AIRPORTS[iata];
		let x = lon;
		while (x - middle > 180) x -= 360;
		while (x - middle < -180) x += 360;
		west = Math.min(west, x);
		east = Math.max(east, x);
		south = Math.min(south, lat);
		north = Math.max(north, lat);
	}

	return [[west, south], [east, north]];
};
