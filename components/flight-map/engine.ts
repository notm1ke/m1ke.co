import { AIRPORTS } from "./data";
import { DitherLayer } from "./layers/dither";
import { GpuDitherLayer } from "./layers/gpu-dither";
import { createPointer } from "./layers/pointer";
import { Scrim, type Rect } from "./layers/scrim";
import type { MapParams } from "./params";
import { PlaneSprites } from "./sprites";
import { createLayout, fitScale, forEachWorldCopy, mercatorY, type Layout, type ViewOverride } from "./geo";
import { buildRoutePaths, planeAlong, PlaneSystem, samplePath, type Plane, type RoutePath, type Sample } from "./planes";

const PULSE_SECONDS = 1.6;

export type RouteLook = { /** multiplies its alpha */ fade: number; /** alpha added on top */ add: number };
export type AirportLook = { /** multiplies its alpha */ fade: number; /** extra size, in css pixels */ grow: number };
export type PlaneLook = { /** 0 to 1: how much the plane is singled out */ emphasis: number; /** nudge off its path, css pixels */ ox: number; oy: number };

/** What the map lets something else decide: a camera, and what is lit, dimmed or singled out. `./explore` plugs in here. */
export interface MapInteraction {
	tick(dt: number): void;
	view(): ViewOverride | null;
	/** How coarse the base layer may be right now: 1 is full detail, 2 is dither pixels twice as big (for while things move). */
	coarse(): number;
	/** A plane's extra say in its speed (1 is normal), called as the planes are stepped. */
	pace(plane: Plane, index: number, dt: number): number;
	routeLook(route: number, out: RouteLook): void;
	airportLook(iata: string, out: AirportLook): void;
	planeLook(index: number, x: number, y: number, heading: number, out: PlaneLook): void;
	/** Drawn over the land, under the routes: device pixels, no transform. */
	drawUnderlay(ctx: CanvasRenderingContext2D, layout: Layout): void;
}

export class MapEngine {
	readonly pointer = createPointer();

	private ctx: CanvasRenderingContext2D;
	private layout: Layout | null = null;
	private paths: RoutePath[] = [];

	private dither: DitherLayer | GpuDitherLayer;
	private scrim = new Scrim();
	private sprites = new PlaneSprites();
	private planes = new PlaneSystem();

	private interaction: MapInteraction | null = null;
	private pace: ((plane: Plane, index: number, dt: number) => number) | undefined;
	private view: ViewOverride | null = null;
	private coarse = 1;
	private routeLook: RouteLook = { fade: 1, add: 0 };
	private airportLook: AirportLook = { fade: 1, grow: 0 };
	private planeLook: PlaneLook = { emphasis: 0, ox: 0, oy: 0 };

	private dirty = true;
	private viewDirty = false;
	/** the base layer has just been rebuilt and must redraw its pattern, whatever its throttle says */
	private freshBase = true;
	private time = 0;
	private lastNow: number | null = null;
	private frozen = false;
	private prerolled = false;
	private scratch: Sample = { x: 0, y: 0, heading: 0 };

	constructor(
		private canvas: HTMLCanvasElement,
		readonly params: MapParams,
		gpu = true,
	) {
		this.ctx = canvas.getContext("2d")!;
		this.dither = (gpu && GpuDitherLayer.create()) || new DitherLayer();
	}

	get fastBase() {
		return this.dither instanceof GpuDitherLayer;
	}

	dispose() {
		if (this.dither instanceof GpuDitherLayer) this.dither.dispose();
	}

	resize(width: number, height: number, dpr: number) {
		// assigning a canvas's size clears it, even to the same value, which is a black frame until the next draw
		const w = Math.round(width * dpr);
		const h = Math.round(height * dpr);
		if (this.canvas.width !== w) this.canvas.width = w;
		if (this.canvas.height !== h) this.canvas.height = h;
		this.layout = createLayout(width, height, dpr, this.params);
		this.dirty = true;
	}

	invalidate() {
		this.dirty = true;
	}

	attach(interaction: MapInteraction | null) {
		this.interaction = interaction;
		this.pace = interaction ? (plane, index, dt) => interaction.pace(plane, index, dt) : undefined;
		this.view = null;
		this.dirty = true;
	}

	get currentLayout() {
		return this.layout;
	}

	get routePaths() {
		return this.paths;
	}

	get planeSystem() {
		return this.planes;
	}

	get clock() {
		return this.time;
	}

	get baseCell() {
		return this.dither.cellSize;
	}

	/** Pixels per radian of the default view (zoom 1 of the camera). */
	get baseScale() {
		return this.layout ? fitScale(this.layout.width, this.layout.height) * this.params.zoom : 1;
	}

	get contentRects() {
		return this.scrim.getRects();
	}

	setScrimRects(rects: Rect[]) {
		this.scrim.setRects(rects);
	}

	/** Reduced motion: nothing animates; the planes are put mid-flight once and left there. */
	setFrozen(frozen: boolean) {
		this.frozen = frozen;
		this.prerolled = false;
		this.dirty = true;
	}

	get isFrozen() {
		return this.frozen;
	}

	frame(now: number) {
		const dt = this.lastNow === null ? 0 : Math.min(0.1, (now - this.lastNow) / 1000);
		this.lastNow = now;
		this.render(dt);
	}

	render(dt = 0) {
		if (!this.layout) return;

		if (this.interaction) {
			this.interaction.tick(dt);
			const next = this.interaction.view();
			const coarse = this.interaction.coarse();
			if (coarse !== this.coarse || this.viewMoved(next)) {
				this.view = next && { ...next };
				this.coarse = coarse;
				this.viewDirty = true;
			}
		}

		if (this.dirty || this.viewDirty) this.rebuild(this.layout!);
		this.preroll();

		const { pointer, params } = this;
		pointer.amount += (pointer.target - pointer.amount) * Math.min(1, dt * 8);

		if (!this.frozen) {
			this.time += dt;
			this.planes.step(dt, this.time, this.paths, params, this.pace);
		}

		const layout = this.layout!;
		const { ctx } = this;
		const { dpr } = layout;

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = 1;
		ctx.fillStyle = params.background;
		ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

		this.dither.draw(ctx, layout, this.time, params, this.freshBase);
		this.freshBase = false;

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = 1;
		this.interaction?.drawUnderlay(ctx, this.layout!);

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		this.drawArcs(layout);
		this.drawAirports(layout);

		// sprites are placed on whole device pixels, so they're drawn without the scale
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		this.drawPlanes(layout);

		// dims everything under the content, planes and arcs included, so nothing bright cuts across the text
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = 1;
		this.scrim.draw(ctx, layout, params);
	}

	/** Whether the camera moved enough since the last build to rebuild (its easing takes a long time to arrive at the last fractions of a pixel). */
	private viewMoved(next: ViewOverride | null) {
		const prev = this.view;
		if (!next && !prev) return false;
		if (!next || !prev || !this.layout) return true;

		const { scale } = this.layout;
		const dLon = Math.abs((((next.centerLon - prev.centerLon + 540) % 360) + 360) % 360 - 180);
		const shiftX = dLon * (Math.PI / 180) * scale;
		const shiftY = Math.abs(mercatorY(next.centerLat) - mercatorY(prev.centerLat)) * scale;

		return Math.abs(Math.log(next.zoom / prev.zoom)) > 0.002 || shiftX > 0.35 || shiftY > 0.35;
	}

	private rebuild(layout: Layout) {
		const full = this.dirty;

		this.layout = createLayout(layout.width, layout.height, layout.dpr, this.params, this.view);
		const fresh = this.layout;

		this.paths = buildRoutePaths(fresh);
		if (full) this.sprites.build(this.params.planeColor, this.params.planeScale, fresh.dpr);

		this.dither.build(fresh, this.params, this.coarse);

		this.freshBase = true;

		this.dirty = false;
		this.viewDirty = false;
	}

	private preroll() {
		if (!this.frozen || this.prerolled || !this.paths.length) return;

		for (let i = 0; i < 90; i++) this.planes.step(0.1, 0, this.paths, this.params);
		this.prerolled = true;
	}

	private drawArcs(layout: Layout) {
		const { ctx, params, paths, interaction, routeLook } = this;
		const { worldWidth } = layout;

		ctx.lineWidth = 1;
		ctx.lineJoin = "round";
		ctx.strokeStyle = params.arcColor;

		if (interaction) {
			paths.forEach((path, i) => {
				interaction.routeLook(i, routeLook);
				const alpha = params.arcAlpha * routeLook.fade + routeLook.add;
				if (alpha < 0.003) return;

				ctx.globalAlpha = Math.min(1, alpha);
				ctx.beginPath();
				for (let k = -1; k <= 1; k++) this.trace(path, 0, path.length, k * worldWidth);
				ctx.stroke();
			});
		} else {
			ctx.globalAlpha = params.arcAlpha;
			ctx.beginPath();
			for (const path of paths) {
				for (let k = -1; k <= 1; k++) this.trace(path, 0, path.length, k * worldWidth);
			}
			ctx.stroke();
		}

		for (const plane of this.planes.planes) {
			if (plane.wait > 0) continue;

			const path = paths[plane.route];
			const flown = plane.progress * path.length;
			const [start, end] = plane.reverse ? [path.length - flown, path.length] : [0, flown];

			let fade = 1;
			let add = 0;
			if (interaction) {
				interaction.routeLook(plane.route, routeLook);
				fade = routeLook.fade;
				add = routeLook.add;
			}

			ctx.globalAlpha = Math.min(1, (params.activeArcAlpha * 0.4 * fade + add * 0.5) * plane.alpha);
			ctx.beginPath();
			for (let k = -1; k <= 1; k++) this.trace(path, 0, path.length, k * worldWidth);
			ctx.stroke();

			ctx.globalAlpha = Math.min(1, (params.activeArcAlpha * fade + add) * plane.alpha);
			ctx.beginPath();
			for (let k = -1; k <= 1; k++) this.trace(path, start, end, k * worldWidth);
			ctx.stroke();
		}
	}

	private trace(path: RoutePath, from: number, to: number, offset: number) {
		const { ctx, scratch } = this;
		const { points, distance } = path;

		samplePath(path, from, scratch);
		ctx.moveTo(scratch.x + offset, scratch.y);

		for (let i = 0; i < distance.length; i++) {
			if (distance[i] > from && distance[i] < to) ctx.lineTo(points[i * 2] + offset, points[i * 2 + 1]);
		}

		samplePath(path, to, scratch);
		ctx.lineTo(scratch.x + offset, scratch.y);
	}

	private drawAirports(layout: Layout) {
		const { ctx, params, planes } = this;
		const margin = 20;

		for (const [iata, airport] of Object.entries(AIRPORTS)) {
			const [x, y] = layout.project(airport.lon, airport.lat);
			if (y < -margin || y > layout.height + margin) continue;

			const age = this.time - (planes.pulses.get(iata) ?? -Infinity);
			const glow = Math.max(0, 1 - age / PULSE_SECONDS);
			const size = params.airportSize + Math.round(glow * 2);

			forEachWorldCopy(layout, x, margin, (px) => {
				ctx.fillStyle = params.airportColor;
				ctx.globalAlpha = 0.5 + 0.5 * glow;
				ctx.fillRect(Math.round(px - size / 2), Math.round(y - size / 2), size, size);

				if (glow > 0) {
					const ring = size + (1 - glow) * 18;
					ctx.strokeStyle = params.airportColor;
					ctx.globalAlpha = glow * 0.6;
					ctx.lineWidth = 1;
					ctx.strokeRect(Math.round(px - ring / 2) + 0.5, Math.round(y - ring / 2) + 0.5, ring, ring);
				}
			});
		}
	}

	private drawPlanes(layout: Layout) {
		const { ctx, params, paths, scratch, interaction, planeLook, routeLook } = this;
		const { dpr } = layout;
		const px = Math.max(1, Math.round(params.planeScale * dpr));
		const margin = 24;

		this.planes.planes.forEach((plane, index) => {
			if (plane.wait > 0) return;

			const path = paths[plane.route];
			const travelled = plane.progress * path.length;
			const turn = plane.reverse ? Math.PI : 0;

			samplePath(path, planeAlong(path, plane), scratch);
			const heading = scratch.heading + turn;
			const headX = scratch.x;
			const headY = scratch.y;

			let alpha = plane.alpha;
			planeLook.emphasis = 0;
			planeLook.ox = 0;
			planeLook.oy = 0;
			if (interaction) {
				interaction.routeLook(plane.route, routeLook);
				interaction.planeLook(index, headX, headY, heading, planeLook);
				alpha *= routeLook.fade;
			}

			const { emphasis, ox, oy } = planeLook;

			const gap = Math.max(3, params.planeScale * 2.5);
			const steps = Math.floor((params.trailLength * (1 + emphasis * 0.6)) / gap);
			ctx.fillStyle = params.planeColor;

			for (let i = 1; i <= steps; i++) {
				const back = travelled - params.planeScale * 5 - i * gap;
				if (back < 0) break;

				samplePath(path, plane.reverse ? path.length - back : back, scratch);
				ctx.globalAlpha = Math.min(1, (1 - i / (steps + 1)) * 0.7 * (1 + emphasis * 0.7) * alpha);
				forEachWorldCopy(layout, scratch.x + ox, margin, (x) => {
					ctx.fillRect(Math.round(x * dpr - px / 2), Math.round((scratch.y + oy) * dpr - px / 2), px, px);
				});
			}

			const y = (headY + oy) * dpr;

			forEachWorldCopy(layout, headX + ox, margin, (x) => {
				this.sprites.draw(ctx, x * dpr, y, heading, alpha);

				if (emphasis > 0.02) {
					const ring = px * 9 + emphasis * px * 3;
					ctx.strokeStyle = params.planeColor;
					ctx.globalAlpha = emphasis * 0.65 * alpha;
					ctx.lineWidth = 1;
					ctx.strokeRect(Math.round(x * dpr - ring / 2) + 0.5, Math.round(y - ring / 2) + 0.5, ring, ring);
				}
			});
		});

		ctx.globalAlpha = 1;
	}
}
