import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";
import { mercatorY, type Layout } from "../geo";

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
// Mercator runs off to infinity at the poles; nothing past these is ever on screen
const MAX_LAT = 85;
const MIN_LAT = -56;

/** The land's outlines already in Mercator terms (x is longitude in radians, y the Mercator y), with a box around each. */
type Rings = {
	points: Float32Array[];
	boxes: Float32Array;
};

const build = (topology: unknown): Rings => {
	const t = topology as Topology<{ land: GeometryCollection }>;
	const collected = feature(t, t.objects.land) as FeatureCollection<Polygon | MultiPolygon> | Feature<Polygon | MultiPolygon>;
	const features = collected.type === "FeatureCollection" ? collected.features : [collected];

	const points: Float32Array[] = [];
	const boxes: number[] = [];

	for (const { geometry } of features) {
		const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
		for (const polygon of polygons) {
			for (const ring of polygon) {
				// Antarctica: nothing south of here is ever on screen, and its outline runs all the way around the world
				if (Math.max(...ring.map(([, lat]) => lat)) < MIN_LAT) continue;

				const out = new Float32Array(ring.length * 2);
				let minX = Infinity;
				let maxX = -Infinity;
				let minY = Infinity;
				let maxY = -Infinity;

				// an outline over the antimeridian jumps from 180 to -180, which would draw a line across the map: unwrap it instead
				let previous = ring[0][0];
				ring.forEach(([rawLon, lat], i) => {
					let lon = rawLon;
					while (lon - previous > 180) lon -= 360;
					while (lon - previous < -180) lon += 360;
					previous = lon;

					const x = lon * RAD;
					const y = mercatorY(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)));
					out[i * 2] = x;
					out[i * 2 + 1] = y;
					minX = Math.min(minX, x);
					maxX = Math.max(maxX, x);
					minY = Math.min(minY, y);
					maxY = Math.max(maxY, y);
				});

				points.push(out);
				boxes.push(minX, maxX, minY, maxY);
			}
		}
	}

	return { points, boxes: Float32Array.from(boxes) };
};

const COARSE = build(land110);
let fine: Rings | null = null;

export const setFineRings = (topology: unknown) => {
	fine = build(topology);
};

/** Draws the land white on black into `cols` by `rows` cells in the layout's view. Rings off screen are skipped by their boxes, and one even-odd fill makes lakes and inland seas holes whichever way they're wound. */
export const drawLandCoverage = (
	ctx: CanvasRenderingContext2D,
	cols: number,
	rows: number,
	layout: Layout,
	cell: number,
	detailed: boolean,
) => {
	const rings = detailed && fine ? fine : COARSE;

	const a = (layout.scale * layout.dpr) / cell;
	const cx = layout.centerLon * RAD;
	const cy = mercatorY(layout.centerLat);

	const halfW = cols / 2 / a;
	const halfH = rows / 2 / a;
	const left = cx - halfW;
	const right = cx + halfW;
	const bottom = cy - halfH;
	const top = cy + halfH;

	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, cols, rows);
	ctx.fillStyle = "#fff";
	ctx.beginPath();

	const { points, boxes } = rings;
	for (let r = 0; r < points.length; r++) {
		const b = r * 4;
		if (boxes[b + 2] > top || boxes[b + 3] < bottom) continue;

		const pts = points[r];
		for (let k = -1; k <= 1; k++) {
			const shift = k * TAU;
			if (boxes[b + 1] + shift < left || boxes[b] + shift > right) continue;

			const ox = cols / 2 + a * (shift - cx);
			const oy = rows / 2 + a * cy;
			ctx.moveTo(ox + a * pts[0], oy - a * pts[1]);
			for (let i = 2; i < pts.length; i += 2) ctx.lineTo(ox + a * pts[i], oy - a * pts[i + 1]);
			ctx.closePath();
		}
	}

	ctx.fill("evenodd");
};
