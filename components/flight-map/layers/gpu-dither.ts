import { hexToRgb } from "../color";
import { fitScale, mercatorY, type Layout } from "../geo";
import type { MapParams } from "../params";
import { bayerMatrix, ditherCell } from "./dither";
import { DETAIL_SCALE } from "./land-mask";
import { buildNoise, NOISE_SIZE } from "./tone";
import { drawLandCoverage } from "./world-rings";

const FULLSCREEN = `#version 300 es
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** First half of the blur (across). Two box blurs in a row are one triangle kernel. */
const BLUR_ACROSS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCover;
uniform int uRadius;
uniform int uCols;
out vec4 color;

void main() {
	ivec2 p = ivec2(gl_FragCoord.xy);
	float span = float(uRadius * 2 + 1);
	float sum = 0.0;
	for (int k = -24; k <= 24; k++) {
		if (abs(k) > uRadius * 2) continue;
		int x = clamp(p.x + k, 0, uCols - 1);
		sum += (span - float(abs(k))) / (span * span) * texelFetch(uCover, ivec2(x, p.y), 0).r;
	}
	color = vec4(sum, 0.0, 0.0, 1.0);
}`;

/** Second half of the blur (down), then the dither: tone from land coverage and noise, compared with a Bayer threshold. */
const DITHER = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uBlurred;
uniform sampler2D uNoise;
uniform ivec2 uSize;
uniform int uRadius;
uniform int uN;
uniform float uBayer[64];
uniform float uLevels;
uniform float uStep;
uniform float uDrift;
uniform float uZoom;
uniform vec2 uWorldOffset;
uniform ivec2 uPhase;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uLandBase;
uniform float uLandSwing;
uniform float uSeaSwing;
out vec4 color;

float noiseAt(vec2 p) {
	int nx = int(floor(p.x * uStep + uDrift)) & 255;
	int ny = int(floor(p.y * uStep + uDrift * 0.6)) & 255;
	return texelFetch(uNoise, ivec2(nx, ny), 0).r;
}

void main() {
	int x = int(gl_FragCoord.x);
	// rows count from the top, as in the canvas
	int y = uSize.y - 1 - int(gl_FragCoord.y);

	float span = float(uRadius * 2 + 1);
	float coverage = 0.0;
	for (int k = -24; k <= 24; k++) {
		if (abs(k) > uRadius * 2) continue;
		int row = clamp(y + k, 0, uSize.y - 1);
		coverage += (span - float(abs(k))) / (span * span) * texelFetch(uBlurred, ivec2(x, row), 0).r;
	}

	// this pixel's place in the world, in the cells of the default view
	vec2 cell = vec2(float(x), float(y));
	vec2 world = (cell - vec2(uSize) * 0.5) / uZoom + uWorldOffset + vec2(uSize) * 0.5;

	// Zoomed in, world-anchored patches would grow with the map. Sampling the next finer scale each time the zoom doubles,
	// and fading between them, keeps them about their usual size.
	float level = log2(max(uZoom, 1.0));
	float whole = floor(level);
	float blend = level - whole;
	float scale = exp2(whole);

	float fine = noiseAt(world * scale);
	float finer = noiseAt(world * scale * 2.0);
	// two unrelated samples averaged are flatter than one, which would fade the patches out half way between scales
	float noise = 0.5 + (mix(fine, finer, blend) - 0.5) / sqrt((1.0 - blend) * (1.0 - blend) + blend * blend);

	float tone = uSeaSwing * noise * (1.0 - coverage) + (uLandBase + uLandSwing * noise) * coverage;

	float threshold = (uBayer[((y + uPhase.y) & (uN - 1)) * uN + ((x + uPhase.x) & (uN - 1))] + 0.5) / uLevels;
	// premultiplied, which is what a WebGL canvas composites as
	color = tone > threshold ? vec4(uColor * uAlpha, uAlpha) : vec4(0.0);
}`;

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
	const shader = gl.createShader(type)!;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		const log = gl.getShaderInfoLog(shader);
		gl.deleteShader(shader);
		throw new Error(`shader: ${log}`);
	}
	return shader;
};

const program = (gl: WebGL2RenderingContext, fragment: string) => {
	const p = gl.createProgram()!;
	gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, FULLSCREEN));
	gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fragment));
	gl.linkProgram(p);
	if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(p)}`);

	const locations = new Map<string, WebGLUniformLocation | null>();
	return { p, at: (name: string) => (locations.has(name) ? locations.get(name)! : (locations.set(name, gl.getUniformLocation(p, name)), locations.get(name)!)) };
};

/** The dither on the GPU: only the land outline is drawn on the CPU, the blur, noise and dither run as shaders. Falls back to the CPU `DitherLayer` without WebGL 2. */
export class GpuDitherLayer {
	readonly fast = true;

	/** `null` when this machine can't do it (no WebGL 2, or the shaders won't build). */
	static create(): GpuDitherLayer | null {
		try {
			return new GpuDitherLayer();
		} catch {
			return null;
		}
	}

	private canvas = document.createElement("canvas");
	private gl: WebGL2RenderingContext;
	private across: ReturnType<typeof program>;
	private dither: ReturnType<typeof program>;
	private coverTexture: WebGLTexture;
	private blurTexture: WebGLTexture;
	private noiseTexture: WebGLTexture;
	private framebuffer: WebGLFramebuffer;

	private cover = document.createElement("canvas");
	private coverCtx = this.cover.getContext("2d")!;

	private cols = 0;
	private rows = 0;
	private cell = 1;
	private layout: Layout | null = null;
	private detailed = false;

	private zoom = 1;
	private worldOffset: [number, number] = [0, 0];
	/** the world's width, in the cells of the default view */
	private worldWidth = 1;
	/** how far the dot pattern has been carried along by dragging, in cells (the matrix repeats, so it only matters mod 8) */
	private phase: [number, number] = [0, 0];
	private previous: { cx: number; cy: number; a: number } | null = null;

	private coverageDirty = true;
	private blurRadius = -1;
	private key = "";
	private matrix = new Float32Array(64);
	private matrixSize = 0;

	private constructor() {
		const gl = this.canvas.getContext("webgl2", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			stencil: false,
			// it's drawn into the map's canvas some frames after it was last drawn, and has to still be there
			preserveDrawingBuffer: true,
			powerPreference: "high-performance",
		});
		if (!gl) throw new Error("no webgl2");
		this.gl = gl;

		this.across = program(gl, BLUR_ACROSS);
		this.dither = program(gl, DITHER);

		const texture = () => {
			const t = gl.createTexture()!;
			gl.bindTexture(gl.TEXTURE_2D, t);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			return t;
		};
		this.coverTexture = texture();
		this.blurTexture = texture();
		this.noiseTexture = texture();
		this.framebuffer = gl.createFramebuffer()!;

		const noise = buildNoise();
		const bytes = new Uint8Array(noise.length);
		for (let i = 0; i < noise.length; i++) bytes[i] = Math.round(noise[i] * 255);
		gl.bindTexture(gl.TEXTURE_2D, this.noiseTexture);
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE_SIZE, NOISE_SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
	}

	get cellSize() {
		return this.cell;
	}

	build(layout: Layout, params: MapParams, _coarse = 1) {
		const { gl } = this;
		this.layout = layout;
		this.cell = ditherCell(params, layout.dpr);

		const cols = Math.ceil((layout.width * layout.dpr) / this.cell);
		const rows = Math.ceil((layout.height * layout.dpr) / this.cell);

		if (cols !== this.cols || rows !== this.rows) {
			this.cols = cols;
			this.rows = rows;

			this.canvas.width = cols;
			this.canvas.height = rows;
			this.cover.width = cols;
			this.cover.height = rows;

			gl.bindTexture(gl.TEXTURE_2D, this.blurTexture);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
			gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.blurTexture, 0);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		}

		this.detailed = layout.scale > DETAIL_SCALE;
		this.coverageDirty = true;

		this.track(layout, params);
	}

	/**
	 * Ties the pattern to the world: the patches are sampled at the pixel's place in the world. The fine dots can't be
	 * scaled, so drags carry them along (in whole cells) and zooms leave them alone.
	 */
	private track(layout: Layout, params: MapParams) {
		const RAD = Math.PI / 180;
		const home = layout.portrait
			? { lon: params.mobileCenterLon, lat: params.mobileCenterLat, zoom: params.mobileZoom }
			: { lon: params.centerLon, lat: params.centerLat, zoom: params.zoom };

		const a0 = (fitScale(layout.width, layout.height) * home.zoom * layout.dpr) / this.cell;
		const a = (layout.scale * layout.dpr) / this.cell;
		const cx = layout.centerLon * RAD;
		const cy = mercatorY(layout.centerLat);

		this.zoom = Math.max(1e-3, a / a0);
		this.worldOffset = [(cx - home.lon * RAD) * a0, (mercatorY(home.lat) - cy) * a0];
		this.worldWidth = a0 * Math.PI * 2;

		const before = this.previous;
		if (before && Math.abs(Math.log(a / before.a)) < 1e-4) {
			// the same scale as last time, so this is a drag; longitude goes the short way round the antimeridian
			const dx = ((((cx - before.cx + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
			this.phase = [(this.phase[0] + a * dx) % 64, (this.phase[1] - a * (cy - before.cy)) % 64];
		}
		this.previous = { cx, cy, a };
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
		const { gl, cols, rows } = this;
		if (!this.layout || cols === 0) return;

		const radius = Math.round(params.blur);
		const key = [
			params.landColor, params.landAlpha, params.bayer, params.landDensity, params.oceanDensity,
			params.noiseAmount, params.noiseScale,
		].join("|");

		let shade = force || key !== this.key || this.isAnimated(params);
		gl.viewport(0, 0, cols, rows);
		gl.disable(gl.BLEND);

		if (this.coverageDirty || radius !== this.blurRadius) {
			if (this.coverageDirty) {
				drawLandCoverage(this.coverCtx, cols, rows, this.layout, this.cell, this.detailed);
				gl.activeTexture(gl.TEXTURE0);
				gl.bindTexture(gl.TEXTURE_2D, this.coverTexture);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.cover);
			}

			gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
			gl.useProgram(this.across.p);
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, this.coverTexture);
			gl.uniform1i(this.across.at("uCover"), 0);
			gl.uniform1i(this.across.at("uRadius"), radius);
			gl.uniform1i(this.across.at("uCols"), cols);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);

			this.coverageDirty = false;
			this.blurRadius = radius;
			shade = true;
		}

		if (shade) {
			this.shade(time, params, radius);
			this.key = key;
		}

		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(this.canvas, 0, 0, cols * this.cell, rows * this.cell);
	}

	private shade(time: number, params: MapParams, radius: number) {
		const { gl, cols, rows, dither } = this;

		if (this.matrixSize !== params.bayer) {
			this.matrix.fill(0);
			this.matrix.set(bayerMatrix(params.bayer));
			this.matrixSize = params.bayer;
		}

		const [r, g, b] = hexToRgb(params.landColor);
		const { landDensity, oceanDensity, noiseAmount } = params;

		gl.useProgram(dither.p);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.blurTexture);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, this.noiseTexture);

		gl.uniform1i(dither.at("uBlurred"), 0);
		gl.uniform1i(dither.at("uNoise"), 1);
		gl.uniform2i(dither.at("uSize"), cols, rows);
		gl.uniform1i(dither.at("uRadius"), radius);
		gl.uniform1i(dither.at("uN"), params.bayer);
		gl.uniform1fv(dither.at("uBayer[0]"), this.matrix);
		gl.uniform1f(dither.at("uLevels"), params.bayer * params.bayer);
		// whole repeats of the noise around the world, or the pattern would have a seam at the antimeridian
		const usual = 0.35 * params.noiseScale;
		const repeats = Math.max(1, Math.round((this.worldWidth * usual) / NOISE_SIZE));
		gl.uniform1f(dither.at("uStep"), (NOISE_SIZE * repeats) / this.worldWidth);
		gl.uniform1f(dither.at("uZoom"), this.zoom);
		gl.uniform2f(dither.at("uWorldOffset"), this.worldOffset[0], this.worldOffset[1]);
		gl.uniform2i(dither.at("uPhase"), Math.round(this.phase[0]), Math.round(this.phase[1]));
		gl.uniform1f(dither.at("uDrift"), time * params.noiseSpeed * 6);
		gl.uniform3f(dither.at("uColor"), r / 255, g / 255, b / 255);
		gl.uniform1f(dither.at("uAlpha"), params.landAlpha);
		gl.uniform1f(dither.at("uLandBase"), landDensity * (1 - noiseAmount));
		gl.uniform1f(dither.at("uLandSwing"), landDensity * noiseAmount * 1.6);
		gl.uniform1f(dither.at("uSeaSwing"), oceanDensity * 2);

		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	dispose() {
		this.gl.getExtension("WEBGL_lose_context")?.loseContext();
	}
}
