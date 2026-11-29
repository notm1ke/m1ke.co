import { geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";
import type { Layout } from "../geo";
import { setFineRings } from "./world-rings";

const topology = land110 as unknown as Topology<{ land: GeometryCollection }>;
const LAND = feature(topology, topology.objects.land);

type LandShape = typeof LAND;
let landDetail: LandShape | null = null;

/** Pixels per radian above which the finer coastline is used, when there is one (see `setLandDetail`). */
export const DETAIL_SCALE = 700;

export const setLandDetail = (topo: unknown) => {
	const t = topo as Topology<{ land: GeometryCollection }>;
	landDetail = feature(t, t.objects.land);
	setFineRings(topo);
};

/** The layout's view as a d3 projection into cells `cell` device pixels wide. Rotated rather than shifted to the center's longitude, so the world wraps correctly on the antimeridian. */
export const layoutProjection = (layout: Layout, cell: number) => {
	const cols = (layout.width * layout.dpr) / cell;
	const rows = (layout.height * layout.dpr) / cell;

	return (
		geoMercator()
			.rotate([-layout.centerLon, 0])
			.center([0, layout.centerLat])
			.scale((layout.scale * layout.dpr) / cell)
			.translate([cols / 2, rows / 2])
			.clipExtent([[0, 0], [cols, rows]])
	);
};

let blurTemp = new Float32Array(0);
let blurSums = new Float64Array(0);

/** Box blur in place, edge pixels clamped; two passes approximate a gaussian. It's the heaviest part of building the land, so the loops are plain adds (clamping only at row ends, a running sum per column down). */
const boxBlur = (data: Float32Array, w: number, h: number, radius: number) => {
	if (radius < 1) return;

	if (blurTemp.length !== data.length) blurTemp = new Float32Array(data.length);
	if (blurSums.length !== w) blurSums = new Float64Array(w);
	const temp = blurTemp;
	const sums = blurSums;
	const span = radius * 2 + 1;
	const inv = 1 / span;
	const last = w - 1;

	for (let pass = 0; pass < 2; pass++) {
		for (let y = 0; y < h; y++) {
			const row = y * w;
			let sum = 0;
			for (let i = -radius; i <= radius; i++) sum += data[row + Math.min(last, Math.max(0, i))];

			let x = 0;
			for (; x <= radius && x <= last; x++) {
				temp[row + x] = sum * inv;
				sum += data[row + Math.min(last, x + radius + 1)] - data[row + Math.max(0, x - radius)];
			}
			for (; x < w - radius - 1; x++) {
				temp[row + x] = sum * inv;
				sum += data[row + x + radius + 1] - data[row + x - radius];
			}
			for (; x < w; x++) {
				temp[row + x] = sum * inv;
				sum += data[row + Math.min(last, x + radius + 1)] - data[row + Math.max(0, x - radius)];
			}
		}

		sums.fill(0);
		for (let i = -radius; i <= radius; i++) {
			const row = Math.min(h - 1, Math.max(0, i)) * w;
			for (let x = 0; x < w; x++) sums[x] += temp[row + x];
		}
		for (let y = 0; y < h; y++) {
			const row = y * w;
			for (let x = 0; x < w; x++) data[row + x] = sums[x] * inv;

			const add = Math.min(h - 1, y + radius + 1) * w;
			const remove = Math.max(0, y - radius) * w;
			for (let x = 0; x < w; x++) sums[x] += temp[add + x] - temp[remove + x];
		}
	}
};

export type LandMask = {
	/** 0 (sea) to 1 (land) for each cell, row by row; soft at the coasts */
	land: Float32Array;
	cols: number;
	rows: number;
};

// reused between builds: the view can change every frame, and a canvas and a big array per frame would be a lot of garbage
let scratch: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;

/** The world's land drawn with d3-geo into square cells `cell` device pixels wide, in the layout's view, then blurred. `reuse` is an earlier result's array, refilled if it's the right size. */
export const buildLandMask = (
	layout: Layout,
	cell: number,
	blur: number,
	reuse?: Float32Array,
	detailed = true,
): LandMask => {
	const { width, height, dpr } = layout;
	const cols = Math.ceil((width * dpr) / cell);
	const rows = Math.ceil((height * dpr) / cell);

	const projection = layoutProjection(layout, cell);

	if (!scratch) {
		const canvas = document.createElement("canvas");
		scratch = { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true })! };
	}
	const { canvas: mask, ctx } = scratch;
	if (mask.width !== cols || mask.height !== rows) {
		mask.width = cols;
		mask.height = rows;
	}

	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, cols, rows);
	ctx.fillStyle = "#fff";
	ctx.beginPath();
	geoPath(projection, ctx)(detailed && landDetail && layout.scale > DETAIL_SCALE ? landDetail : LAND);
	ctx.fill();

	const pixels = ctx.getImageData(0, 0, cols, rows).data;
	const land = reuse && reuse.length === cols * rows ? reuse : new Float32Array(cols * rows);
	for (let i = 0; i < land.length; i++) land[i] = pixels[i * 4] / 255;

	boxBlur(land, cols, rows, Math.round(blur));
	return { land, cols, rows };
};
