import { geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";
import { AIRPORTS, ROUTES } from "../flight-map/data";
import { createLayout, greatCircle } from "../flight-map/geo";
import { bayerMatrix } from "../flight-map/layers/dither";
import { layoutProjection } from "../flight-map/layers/land-mask";
import { buildNoise, NOISE_SIZE } from "../flight-map/layers/tone";
import { DEFAULT_PARAMS } from "../flight-map/params";

export const OG_SIZE = { width: 1200, height: 630 };

/** CSS pixels per dither pixel: much coarser than the page's, so the land still reads in a small link preview. */
const CELL = 3;
const LAND_DENSITY = 0.68;
const OCEAN_DENSITY = 0.07;
const NOISE_AMOUNT = 0.55;

const topology = land110 as unknown as Topology<{ land: GeometryCollection }>;
const LAND = feature(topology, topology.objects.land);

const layout = createLayout(OG_SIZE.width, OG_SIZE.height, 1, DEFAULT_PARAMS);

/** The land as a 1px-per-pixel mask: the projected rings filled with the even-odd rule, which leaves the lakes out. */
const rasterizeLand = (width: number, height: number) => {
	const rings: Array<Array<[number, number]>> = [];
	let ring: Array<[number, number]> = [];

	const context = {
		moveTo: (x: number, y: number) => rings.push((ring = [[x, y]])),
		lineTo: (x: number, y: number) => ring.push([x, y]),
		closePath: () => {},
		arc: () => {},
	};
	geoPath(layoutProjection(layout, 1), context as unknown as CanvasRenderingContext2D)(LAND);

	const crossings: number[][] = Array.from({ length: height }, () => []);
	for (const points of rings) {
		for (let i = 0; i < points.length; i++) {
			const [x0, y0] = points[i];
			const [x1, y1] = points[(i + 1) % points.length];
			if (y0 === y1) continue;

			const first = Math.max(0, Math.ceil(Math.min(y0, y1) - 0.5));
			const last = Math.min(height - 1, Math.ceil(Math.max(y0, y1) - 0.5) - 1);
			for (let y = first; y <= last; y++) crossings[y].push(x0 + ((y + 0.5 - y0) * (x1 - x0)) / (y1 - y0));
		}
	}

	const mask = new Uint8Array(width * height);
	crossings.forEach((xs, y) => {
		xs.sort((a, b) => a - b);
		for (let i = 0; i + 1 < xs.length; i += 2) {
			const from = Math.max(0, Math.ceil(xs[i] - 0.5));
			const to = Math.min(width, Math.ceil(xs[i + 1] - 0.5));
			for (let x = from; x < to; x++) mask[y * width + x] = 1;
		}
	});

	return mask;
};

const blur = (data: Float32Array, cols: number, rows: number) => {
	const out = new Float32Array(data.length);
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) {
			let sum = 0;
			for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					sum += data[Math.min(rows - 1, Math.max(0, y + dy)) * cols + Math.min(cols - 1, Math.max(0, x + dx))];
				}
			}
			out[y * cols + x] = sum / 9;
		}
	}
	return out;
};

/** The land, dithered the way the page does it (soft coast, patchy noise, a 2x2 Bayer matrix), as one SVG path of runs. */
export const landPath = () => {
	const { width, height } = OG_SIZE;
	const cols = Math.ceil(width / CELL);
	const rows = Math.ceil(height / CELL);

	const mask = rasterizeLand(width, height);
	let coverage = new Float32Array(cols * rows);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) coverage[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] += mask[y * width + x];
	}
	coverage = blur(blur(coverage.map((v) => v / (CELL * CELL)), cols, rows), cols, rows);

	const noise = buildNoise();
	const matrix = bayerMatrix(2);

	let d = "";
	for (let y = 0; y < rows; y++) {
		let start = -1;
		const flush = (end: number) => {
			if (start >= 0) d += `M${start * CELL} ${y * CELL}h${(end - start) * CELL}v${CELL}h${-(end - start) * CELL}z`;
			start = -1;
		};

		for (let x = 0; x < cols; x++) {
			const base = OCEAN_DENSITY + (LAND_DENSITY - OCEAN_DENSITY) * coverage[y * cols + x];
			const n = noise[(y % NOISE_SIZE) * NOISE_SIZE + (x % NOISE_SIZE)];
			const tone = base * (1 + NOISE_AMOUNT * (n - 0.5) * 2);
			const on = tone > (matrix[(y % 2) * 2 + (x % 2)] + 0.5) / 4;

			if (on && start < 0) start = x;
			if (!on) flush(x);
		}
		flush(cols);
	}

	return d;
};

const round = (n: number) => Math.round(n * 10) / 10;

type Line = Array<[number, number]>;

/** A great circle in pixels, then again a world's width either side so one that leaves an edge comes back in. */
const linesBetween = (from: string, to: string) => {
	const a = AIRPORTS[from];
	const b = AIRPORTS[to];
	const points = greatCircle([a.lon, a.lat], [b.lon, b.lat]).map(([lon, lat]) => layout.project(lon, lat));

	return [-layout.worldWidth, 0, layout.worldWidth]
		.map((shift): Line => points.map(([x, y]) => [x + shift, y]))
		.filter((line) => line.some(([x]) => x >= 0 && x <= OG_SIZE.width));
};

const routeLines = () => ROUTES.map((route) => linesBetween(route.from, route.to));

const toPath = (line: Line) => line.map(([x, y], i) => `${i === 0 ? "M" : "L"}${round(x)} ${round(y)}`).join("");

/** One path per route. */
export const arcPaths = () => routeLines().map((lines) => lines.map(toPath).join(""));

/** A plane seen from above, nose up: the page's own sprite. */
const PLANE = [
	"....#....",
	"....#....",
	"...###...",
	"...###...",
	".#######.",
	"#########",
	"....#....",
	"....#....",
	"...###...",
];
const PLANE_PIXEL = CELL;
/** The sprite turned to `heading` (the way it's moving on screen) and centered on (x, y), as one path of 1px runs. Each sprite pixel is `PLANE_PIXEL` wide, and the turning is done on the 1px grid, so a diagonal plane stays solid instead of breaking up. */
const planePath = (x: number, y: number, heading: number) => {
	const turn = heading + Math.PI / 2;
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);
	const half = Math.ceil((PLANE.length * PLANE_PIXEL * Math.SQRT2) / 2);
	const sourceHalf = (PLANE.length * PLANE_PIXEL) / 2;
	const cx = Math.round(x);
	const cy = Math.round(y);

	let d = "";
	for (let row = -half; row < half; row++) {
		let start: number | null = null;
		for (let col = -half; col <= half; col++) {
			const dx = col + 0.5;
			const dy = row + 0.5;
			const sx = Math.floor((dx * cos + dy * sin + sourceHalf) / PLANE_PIXEL);
			const sy = Math.floor((-dx * sin + dy * cos + sourceHalf) / PLANE_PIXEL);
			const on = col < half && PLANE[sy]?.[sx] === "#";

			if (on && start === null) start = col;
			if (!on && start !== null) {
				d += `M${cx + start} ${cy + row}h${col - start}v1h${start - col}z`;
				start = null;
			}
		}
	}
	return d;
};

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
	FLIGHTS.flatMap(({ from, to, along }) => {
		// the copy of the route that's in the picture at that point (a transpacific one is cut by the edge)
		for (const line of linesBetween(from, to)) {
			const at = Math.min(line.length - 2, Math.max(1, Math.round((line.length - 1) * along)));
			const [x, y] = line[at];
			if (x < 40 || x > OG_SIZE.width - 40 || y < 40 || y > OG_SIZE.height - 40) continue;

			const [x0, y0] = line[at - 1];
			const [x1, y1] = line[at + 1];
			return [{ plane: planePath(x, y, Math.atan2(y1 - y0, x1 - x0)), flown: toPath(line.slice(0, at + 1)) }];
		}
		return [];
	});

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
