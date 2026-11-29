import { geoDistance, geoInterpolate } from "d3-geo";
import type { MapParams } from "./params";

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;

/** Mercator height of the world as drawn (54.6 S to 83.5 N), in radians. */
const MERCATOR_SPAN = 3.94;

export const mercatorY = (latDeg: number) => Math.log(Math.tan(Math.PI / 4 + (latDeg * RAD) / 2));

export const latFromMercator = (y: number) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD;

export const MERCATOR_RANGE = { min: mercatorY(-54.6), max: mercatorY(83.5) };

/** Pixels per radian that fits the world to a box at zoom 1 (what `zoom` multiplies). */
export const fitScale = (width: number, height: number) => Math.max(width / TAU, height / MERCATOR_SPAN);

/** A view that replaces the default one (a camera): `zoom` multiplies the view's own zoom. Ignored on a portrait screen. */
export type ViewOverride = { zoom: number; centerLon: number; centerLat: number };

export type Layout = {
	width: number;
	height: number;
	dpr: number;
	/** a portrait screen (a phone), which gets its own view */
	portrait: boolean;
	centerLon: number;
	centerLat: number;
	/** pixels per radian: the Mercator scale */
	scale: number;
	/** how wide the whole world is, in css pixels (a route that crosses the antimeridian re-enters this far over) */
	worldWidth: number;
	/** longitude and latitude, in degrees, to css pixels. Longitude may be outside [-180, 180]: it isn't wrapped. */
	project: (lon: number, lat: number) => [number, number];
	/** css pixels back to longitude and latitude, in degrees. Longitude is not wrapped. */
	unproject: (x: number, y: number) => [lon: number, lat: number];
};

type ViewParams = Pick<
	MapParams,
	"zoom" | "centerLon" | "centerLat" | "mobileZoom" | "mobileCenterLon" | "mobileCenterLat"
>;

/** Where the world sits in a box. A portrait screen uses the mobile view (centered on the US). Every layer projects through this one function, so they can't drift apart. */
export const createLayout = (
	width: number,
	height: number,
	dpr: number,
	view: ViewParams,
	override: ViewOverride | null = null,
): Layout => {
	const portrait = width / height < 0.9;
	const camera = portrait ? null : override;
	const zoom = portrait ? view.mobileZoom : view.zoom * (camera?.zoom ?? 1);
	const centerLon = portrait ? view.mobileCenterLon : (camera?.centerLon ?? view.centerLon);
	const centerLat = portrait ? view.mobileCenterLat : (camera?.centerLat ?? view.centerLat);

	const scale = fitScale(width, height) * zoom;
	const centerX = centerLon * RAD;
	const centerY = mercatorY(centerLat);

	return {
		width,
		height,
		dpr,
		portrait,
		centerLon,
		centerLat,
		scale,
		worldWidth: TAU * scale,
		project: (lon, lat) => [
			width / 2 + scale * (lon * RAD - centerX),
			height / 2 - scale * (mercatorY(lat) - centerY),
		],
		unproject: (x, y) => [
			centerLon + (x - width / 2) / scale / RAD,
			latFromMercator(centerY - (y - height / 2) / scale),
		],
	};
};

export type LonLat = [lon: number, lat: number];

/** Points along the great circle between two places, with longitude unwrapped so it never jumps by 360 (NRT to SFO runs 140, 170, 200, 238). It leaves the map's edge as one line; drawing it again a world's width over covers the re-entry. */
export const greatCircle = (from: LonLat, to: LonLat): LonLat[] => {
	const steps = Math.max(16, Math.ceil(geoDistance(from, to) * 64));
	const interpolate = geoInterpolate(from, to);
	const points: LonLat[] = [];

	let previous = from[0];
	for (let i = 0; i <= steps; i++) {
		const [lon, lat] = interpolate(i / steps);

		let unwrapped = lon;
		while (unwrapped - previous > 180) unwrapped -= 360;
		while (unwrapped - previous < -180) unwrapped += 360;

		previous = unwrapped;
		points.push([unwrapped, lat]);
	}

	return points;
};

/** Calls `draw` with x, and again with x shifted a world's width either way, wherever that lands inside the box. */
export const forEachWorldCopy = (layout: Layout, x: number, margin: number, draw: (x: number) => void) => {
	for (let k = -1; k <= 1; k++) {
		const shifted = x + k * layout.worldWidth;
		if (shifted >= -margin && shifted <= layout.width + margin) draw(shifted);
	}
};
