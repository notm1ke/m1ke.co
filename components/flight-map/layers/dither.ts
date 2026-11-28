import { hexToRgb } from "../color";
import type { Layout } from "../geo";
import type { MapParams } from "../params";
import { buildLandMask } from "./land-mask";
import { buildNoise, NOISE_SIZE } from "./tone";

export const bayerMatrix = (n: 2 | 4 | 8): Uint8Array => {
	let m = [[0]];
	for (let size = 1; size < n; size *= 2) {
		const next: number[][] = Array.from({ length: size * 2 }, () => new Array(size * 2).fill(0));
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const v = m[y][x] * 4;
				next[y][x] = v;
				next[y][x + size] = v + 2;
				next[y + size][x] = v + 3;
				next[y + size][x + size] = v + 1;
			}
		}
		m = next;
	}

	return Uint8Array.from(m.flat());
};

/** Device pixels per dither pixel. Anything drawn to line up with the dither (a highlight) needs the same number. */
export const ditherCell = (params: Pick<MapParams, "pixelSize">, dpr: number) =>
	Math.max(1, Math.round(params.pixelSize * dpr));

/** The land turned into a tone (soft at the coasts, patchy from drifting noise), dithered with a Bayer matrix at the dither's own resolution, then scaled up with smoothing off. */
export class DitherLayer {
	private noise = buildNoise();
	private land = new Float32Array(0);
	private cols = 0;
	private rows = 0;
	private cell = 1;

	private out = document.createElement("canvas");
	private outCtx = this.out.getContext("2d")!;
	private image: ImageData | null = null;

	private matrix = bayerMatrix(2);
	private matrixSize: 2 | 4 | 8 = 2;
	private lastDither = -Infinity;
	private ditherKey = "";

	get cellSize() {
		return this.cell;
	}

	/** `coarse` makes the dither pixels that many times bigger, which is that many squared times cheaper to build. */
	build(layout: Layout, params: MapParams, coarse = 1) {
		this.cell = ditherCell(params, layout.dpr) * coarse;

		// the finer coastline costs several times as much to draw, so it waits until the view has stopped
		const mask = buildLandMask(layout, this.cell, params.blur, this.land, coarse === 1);
		this.land = mask.land;
		this.cols = mask.cols;
		this.rows = mask.rows;

		if (this.out.width !== this.cols || this.out.height !== this.rows || !this.image) {
			this.out.width = this.cols;
			this.out.height = this.rows;
			this.image = this.outCtx.createImageData(this.cols, this.rows);
		}
		this.ditherKey = "";
		this.lastDither = -Infinity;
	}

	isAnimated(params: MapParams) {
		return params.noiseSpeed > 0;
	}

	/** Draws in device pixels: the context must have no transform. */
	draw(
		ctx: CanvasRenderingContext2D,
		layout: Layout,
		time: number,
		params: MapParams,
		force: boolean,
	) {
		if (!this.image) return;

		const key = [
			params.landColor, params.landAlpha, params.bayer, params.landDensity, params.oceanDensity,
			params.noiseAmount, params.noiseScale,
		].join("|");

		// ~30 fps is plenty for a slow drift, and keeps the CPU dither cheap
		const due = time - this.lastDither > 1 / 30;
		if (force || key !== this.ditherKey || (this.isAnimated(params) && due)) {
			this.dither(time, params);
			this.ditherKey = key;
			this.lastDither = time;
		}

		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(this.out, 0, 0, this.cols * this.cell, this.rows * this.cell);
	}

	private dither(time: number, params: MapParams) {
		if (this.matrixSize !== params.bayer) {
			this.matrix = bayerMatrix(params.bayer);
			this.matrixSize = params.bayer;
		}

		const n = this.matrixSize;
		const levels = n * n;
		const mask = n - 1;
		const { cols, rows, cell, land, noise, matrix } = this;
		const pixels = new Uint32Array(this.image!.data.buffer);
		const [r, g, b] = hexToRgb(params.landColor);
		const on = ((Math.round(params.landAlpha * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;

		const step = 0.35 * params.noiseScale;
		const drift = time * params.noiseSpeed * 6;

		// land is patchy where the noise says so, the sea gets a faint speckle (the GPU shader has the same arithmetic)
		const { landDensity, oceanDensity, noiseAmount } = params;
		const landBase = landDensity * (1 - noiseAmount);
		const landSwing = landDensity * noiseAmount * 1.6;
		const seaSwing = oceanDensity * 2;

		for (let y = 0; y < rows; y++) {
			const noiseRow = (Math.floor(y * step + drift * 0.6) & (NOISE_SIZE - 1)) * NOISE_SIZE;
			const matrixRow = (y & mask) * n;
			let i = y * cols;

			for (let x = 0; x < cols; x++, i++) {
				const value = noise[noiseRow + (Math.floor(x * step + drift) & (NOISE_SIZE - 1))];
				const coverage = land[i];
				const tone = seaSwing * value * (1 - coverage) + (landBase + landSwing * value) * coverage;

				pixels[i] = tone > (matrix[matrixRow + (x & mask)] + 0.5) / levels ? on : 0;
			}
		}

		this.outCtx.putImageData(this.image!, 0, 0);
	}
}
