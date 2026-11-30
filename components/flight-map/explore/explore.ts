import { geoDistance, geoPath } from "d3-geo";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { AIRPORTS, ROUTES } from "../data";
import type { AirportLook, MapEngine, MapInteraction, PlaneLook, RouteLook } from "../engine";
import { forEachWorldCopy, mercatorY, type Layout, type ViewOverride } from "../geo";
import { bayerMatrix, ditherCell } from "../layers/dither";
import { DETAIL_SCALE, layoutProjection, setLandDetail } from "../layers/land-mask";
import { planeAlong, samplePath, type Plane, type Sample } from "../planes";
import { Camera, frameOf, wrap180, type CameraState, type Frame } from "./camera";
import { countryAt, focusBoundsOf, hasCountryDetail, setCountryDetail, shapeOf } from "./countries";
import { routesOfAirport, routesOfCountry, VISITED } from "./info";
import type { ExploreParams } from "./params";
import { HoverTip } from "./tooltip";
import { placeAnchor, subscribePlace, type Place } from "./place";
import { clearFocus, getFocus, getPreview, setFocus, subscribeFocus, subscribePreview, type Focus } from "./store";
import { hexToRgb } from "../color";

type Hover =
	| { kind: "airport"; iata: string }
	| { kind: "route"; route: number }
	| { kind: "country"; name: string };

const AIRPORTS_LIST = Object.entries(AIRPORTS);
const DRAG_THRESHOLD = 4;
const AIRPORT_REACH = 11;
const PLANE_REACH = 16;
const ARC_REACH = 7;
const PLACE_PULSE = 2.2;

const smoothstep = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return x * x * (3 - 2 * x);
};

const keyOf = (hover: Hover | null) =>
	!hover ? "" : hover.kind === "airport" ? `a:${hover.iata}` : hover.kind === "route" ? `r:${hover.route}` : `c:${hover.name}`;

const distanceToSegment = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
	const dx = bx - ax;
	const dy = by - ay;
	const lengthSquared = dx * dx + dy * dy;
	const t = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
	return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

/** Mouse interaction with the map, plugged into the engine as its `MapInteraction`. Self-contained: removing this folder takes the feature out. */
export class Explore implements MapInteraction {
	private camera = new Camera();
	private frame: Frame | null = null;
	private override: ViewOverride = { zoom: 1, centerLon: 0, centerLat: 0 };

	private enabled = false;
	private overMap = false;
	private client = { x: 0, y: 0 };
	private drag: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null;
	private keepCamera = false;

	private place: Place | null = null;
	/** the place as drawn: it stays after `place` clears, while it fades out */
	private shown: Place | null = null;
	private placeFade = 0;
	/** where the camera was before a place took it, to go back to */
	private returnTo: CameraState | null = null;
	/** the camera's easing while it flies to or from a place; it goes back to the usual once it arrives */
	private flightRate: number | null = null;
	private fontFamily = "";

	private hover: Hover | null = null;
	private hoverKey = "";

	private highlights = new Map<string, number>();

	private fade = new Float32Array(ROUTES.length).fill(1);
	private add = new Float32Array(ROUTES.length);
	private excite: number[] = [];
	private routeExcite = new Float32Array(ROUTES.length);
	private scratch: Sample = { x: 0, y: 0, heading: 0 };

	private pattern: { key: string; value: CanvasPattern } | null = null;
	private projection: { layout: Layout; value: ReturnType<typeof layoutProjection> } | null = null;

	private tooltip: HTMLDivElement | null = null;
	private tipRoot: Root | null = null;
	private detailRequested = false;
	private cleanups: Array<() => void> = [];
	private moving = false;

	private touchless: MediaQueryList;

	constructor(
		private engine: MapEngine,
		private container: HTMLElement,
		private params: ExploreParams,
	) {
		this.touchless = window.matchMedia("(hover: hover) and (pointer: fine)");
	}


	attach() {
		const { container } = this;

		this.engine.attach(this);
		const previousEvents = container.style.pointerEvents;
		container.style.pointerEvents = "auto";

		const on = <K extends keyof HTMLElementEventMap>(
			type: K,
			handler: (event: HTMLElementEventMap[K]) => void,
			options?: AddEventListenerOptions,
		) => {
			container.addEventListener(type, handler, options);
			this.cleanups.push(() => container.removeEventListener(type, handler, options));
		};

		on("pointerdown", this.onPointerDown);
		on("pointermove", this.onPointerMove);
		on("pointerup", this.onPointerUp);
		on("pointercancel", this.onPointerUp);
		on("pointerleave", this.onPointerLeave);
		on("wheel", this.onWheel, { passive: false });

		// the finer coastlines are a big download: fetched when the page is idle
		const idle = window.requestIdleCallback
			? window.requestIdleCallback(() => void this.loadDetail(), { timeout: 4000 })
			: window.setTimeout(() => void this.loadDetail(), 2500);
		this.cleanups.push(() => (window.cancelIdleCallback ? window.cancelIdleCallback(idle) : window.clearTimeout(idle)));

		window.addEventListener("keydown", this.onKeyDown);
		this.cleanups.push(() => window.removeEventListener("keydown", this.onKeyDown));
		this.cleanups.push(subscribeFocus(this.onFocus));
		this.cleanups.push(subscribePlace(this.onPlace));
		this.cleanups.push(subscribePreview(() => this.poke()));

		this.cleanups.push(() => {
			container.style.pointerEvents = previousEvents;
			container.style.cursor = "";
			document.body.style.userSelect = "";
			this.tipRoot?.unmount();
			this.tipRoot = null;
			this.tooltip?.remove();
		});
	}

	dispose() {
		cancelAnimationFrame(this.pokeFrame);
		window.clearTimeout(this.settleTimer);
		this.cleanups.forEach((cleanup) => cleanup());
		this.cleanups = [];
		this.engine.attach(null);
		this.keepCamera = true;
		clearFocus();
	}

	private pokeFrame = 0;

	/** Reduced motion: nothing runs a frame loop, so a change has to draw itself. Once per frame however many changes came in: a trackpad sends many wheel events per frame, and each draw is a full rebuild. */
	private poke() {
		if (!this.engine.isFrozen || this.pokeFrame) return;
		this.pokeFrame = requestAnimationFrame(() => {
			this.pokeFrame = 0;
			this.engine.render(0);
		});
	}

	/** How long the camera has to stay put before the map is drawn at full detail again. */
	private static readonly SETTLE_MS = 180;
	private settleAt = 0;
	private settleTimer = 0;

	/** Without easing nothing is ever `moving`, so a camera that changed this tick is treated as moving for a moment: coarse while it does, then sharp. */
	private noteCameraChange() {
		this.settleAt = performance.now() + Explore.SETTLE_MS;
		window.clearTimeout(this.settleTimer);
		this.settleTimer = window.setTimeout(() => this.poke(), Explore.SETTLE_MS + 20);
	}

	private paused = false;

	/** Not while a dialog is open, while dragging, or over the page's content (the vignette area, where the map is just a backdrop). */
	private canHover() {
		return (
			this.enabled &&
			!this.paused &&
			this.overMap &&
			!this.drag?.moved &&
			this.engine.pointer.target > 0 &&
			!this.overContent(this.engine.pointer.x, this.engine.pointer.y)
		);
	}

	/** The vignette runs from the screen's top left corner out to the far edge of the content, so that's the area. */
	private overContent(x: number, y: number) {
		return this.engine.contentRects.some((r) => x <= r.x + r.width && y <= r.y + r.height);
	}

	private suspended() {
		return Boolean(document.querySelector('[role="dialog"]'));
	}

	private get snap() {
		return this.engine.isFrozen;
	}

	private ease(dt: number, rate: number) {
		return this.snap ? 1 : 1 - Math.exp(-dt * rate);
	}


	view(): ViewOverride | null {
		if (!this.enabled || !this.frame) return null;

		const { camera, override } = this;
		override.zoom = camera.zoom;
		override.centerLon = wrap180(camera.cur.lon);
		override.centerLat = camera.lat;
		return override;
	}

	tick(dt: number) {
		const layout = this.engine.currentLayout;
		if (!layout) return;

		const { params } = this;
		const map = this.engine.params;

		const enabled = this.touchless.matches && !layout.portrait;
		if (enabled !== this.enabled) {
			this.enabled = enabled;
			if (!enabled) this.reset();
		}
		if (!enabled) return;

		// A dialog over the page pauses the interaction, nothing more: the camera and the focus stay where they were.
		this.paused = this.suspended();

		const frame = (this.frame = frameOf(
			layout.width,
			layout.height,
			map.zoom,
			map.centerLon,
			map.centerLat,
			this.freeArea(layout.width, layout.height).left,
		));
		this.camera.maxZoom = params.maxZoom;
		this.camera.wrapMargin = params.wrapMargin;
		if (this.camera.target.z === 0 && this.camera.cur.z === 0 && !this.moving) this.camera.reset(frame);
		const { cur } = this.camera;
		const { lon, y, z } = cur;
		this.moving = this.camera.update(frame, dt, this.flightRate ?? params.smoothing, this.snap);
		if (!this.moving) this.flightRate = null;
		if (this.snap && (cur.lon !== lon || cur.y !== y || cur.z !== z)) this.noteCameraChange();

		this.placeFade += ((this.place ? 1 : 0) - this.placeFade) * this.ease(dt, this.place ? 3 : 8);
		if (!this.place && this.placeFade < 0.01) {
			this.placeFade = 0;
			this.shown = null;
		}

		this.routeExcite.fill(0);
		const active = this.canHover();
		// a drag keeps what was lit when it began: letting go of it would fade the country out as you pan, and light it again on release
		this.hover = active ? this.resolveHover(layout, this.landIsStale(layout)) : this.drag?.moved ? this.hover : null;

		const key = keyOf(this.hover);
		if (key !== this.hoverKey) {
			this.hoverKey = key;
			this.container.style.cursor = this.isClickable(this.hover) ? "pointer" : "";
		}
		this.syncTooltip();

		this.updateLooks(dt);
	}

	coarse() {
		if (this.engine.fastBase) return 1;
		return this.enabled && (this.moving || this.drag?.moved || performance.now() < this.settleAt)
			? Math.max(1, Math.round(this.params.motionCell))
			: 1;
	}

	pace(plane: Plane, index: number, dt: number) {
		const path = this.engine.routePaths[plane.route];
		const { pointer } = this.engine;
		const layout = this.engine.currentLayout;
		const active = this.canHover() && pointer.amount > 0.01;

		let target = 0;
		if (path && layout && plane.wait <= 0 && active) {
			const { dx, dy } = this.offsetFrom(planeAlong(path, plane), path, layout);
			target = smoothstep(1 - Math.hypot(dx, dy) / this.params.planeReach) * Math.min(1, pointer.amount * 2);
		}

		const e = (this.excite[index] ?? 0) + (target - (this.excite[index] ?? 0)) * this.ease(dt, 10);
		this.excite[index] = e;
		this.routeExcite[plane.route] = Math.max(this.routeExcite[plane.route], e);

		return 1 - this.params.planeSlow * e;
	}

	routeLook(route: number, out: RouteLook) {
		out.fade = this.fade[route];
		out.add = this.add[route] + this.routeExcite[route] * this.params.glow;
	}

	airportLook(iata: string, out: AirportLook) {
		const routes = routesOfAirport[iata];
		let fade = routes?.length ? 0 : 1;
		for (const route of routes ?? []) fade = Math.max(fade, this.fade[route]);

		const focus = getFocus();
		const hovered = this.hover?.kind === "airport" && this.hover.iata === iata;
		const focused = focus?.kind === "airport" && focus.iata === iata;

		out.fade = fade;
		out.grow = hovered || focused ? 2 : 0;
	}

	planeLook(index: number, x: number, y: number, heading: number, out: PlaneLook) {
		const e = this.excite[index] ?? 0;
		out.emphasis = e;
		out.ox = 0;
		out.oy = 0;

		const nudge = this.params.planeNudge * e;
		if (nudge < 0.05) return;

		// aside, away from the cursor: the side of the path it's not on
		const nx = -Math.sin(heading);
		const ny = Math.cos(heading);
		const layout = this.engine.currentLayout;
		const { pointer } = this.engine;
		let dx = pointer.x - x;
		if (layout) dx = ((((dx + layout.worldWidth / 2) % layout.worldWidth) + layout.worldWidth) % layout.worldWidth) - layout.worldWidth / 2;
		const side = nx * dx + ny * (pointer.y - y) >= 0 ? 1 : -1;

		out.ox = -side * nx * nudge;
		out.oy = -side * ny * nudge;
	}

	drawUnderlay(ctx: CanvasRenderingContext2D, layout: Layout) {
		this.drawPlace(ctx, layout);
		if (this.highlights.size === 0) return;

		const map = this.engine.params;
		// the base layer only uses the finer coastline once the view has stopped, so the highlight does the same
		const detailed = hasCountryDetail() && layout.scale > DETAIL_SCALE && this.engine.baseCell <= ditherCell(map, layout.dpr);
		const pattern = this.patternFor(ctx, layout);

		if (this.projection?.layout !== layout) this.projection = { layout, value: layoutProjection(layout, 1) };
		const path = geoPath(this.projection.value, ctx);

		// zoomed in, the country is most of the screen, and a full-strength light on all of it is just a wash
		const calm = 1 / (1 + Math.max(0, layout.scale / this.engine.baseScale - 1) * 0.3);

		ctx.fillStyle = pattern;
		for (const [name, amount] of this.highlights) {
			const shape = shapeOf(name, detailed);
			if (!shape) continue;

			ctx.globalAlpha = Math.min(1, amount * map.landAlpha * 1.2 * calm);
			ctx.beginPath();
			path(shape);
			ctx.fill();
		}

		ctx.globalAlpha = 1;
	}

	/** The dither pattern a highlight is filled with, aligned to the base layer's grid. */
	private patternFor(ctx: CanvasRenderingContext2D, layout: Layout) {
		const map = this.engine.params;
		const cell = this.engine.baseCell;
		const key = [map.bayer, cell, map.landColor, this.params.highlight].join("|");
		if (this.pattern?.key === key) return this.pattern.value;

		const n = map.bayer;
		const matrix = bayerMatrix(n);
		const tile = document.createElement("canvas");
		tile.width = tile.height = n * cell;
		const t = tile.getContext("2d")!;

		const [r, g, b] = hexToRgb(map.landColor);
		t.fillStyle = `rgb(${r},${g},${b})`;
		for (let y = 0; y < n; y++) {
			for (let x = 0; x < n; x++) {
				if ((matrix[y * n + x] + 0.5) / (n * n) < this.params.highlight) t.fillRect(x * cell, y * cell, cell, cell);
			}
		}

		const value = ctx.createPattern(tile, "repeat")!;
		this.pattern = { key, value };
		return value;
	}


	private litRoutes(): { routes: number[]; glow: number } | null {
		const { hover } = this;
		const { glow, airportGlow } = this.params;
		if (hover?.kind === "airport") return { routes: routesOfAirport[hover.iata] ?? [], glow };
		if (hover?.kind === "route") return { routes: [hover.route], glow };

		const preview = getPreview();
		if (preview !== null) return { routes: [preview], glow };

		const focus = getFocus();
		if (focus?.kind === "route") return { routes: [focus.route], glow: airportGlow };
		if (focus?.kind === "airport") return { routes: routesOfAirport[focus.iata] ?? [], glow: airportGlow };
		if (focus?.kind === "country") return { routes: routesOfCountry(focus.name), glow: glow * 0.7 };
		return null;
	}

	private updateLooks(dt: number) {
		const { params } = this;
		const lit = this.litRoutes();
		const e = this.ease(dt, 9);

		const set = lit ? new Set(lit.routes) : null;
		for (let i = 0; i < this.fade.length; i++) {
			const on = !set || set.has(i);
			const fadeTarget = on ? 1 : params.dim;
			const addTarget = set && on ? lit!.glow : 0;
			this.fade[i] += (fadeTarget - this.fade[i]) * e;
			this.add[i] += (addTarget - this.add[i]) * e;
		}

		const wanted = new Set<string>();
		if (this.hover?.kind === "country") wanted.add(this.hover.name);
		const focus = getFocus();
		if (focus?.kind === "country") wanted.add(focus.name);

		const rise = this.ease(dt, 14);
		const fall = this.ease(dt, 8);
		for (const name of wanted) {
			const amount = this.highlights.get(name) ?? 0;
			this.highlights.set(name, amount + (1 - amount) * rise);
		}
		for (const [name, amount] of this.highlights) {
			if (wanted.has(name)) continue;
			const next = amount * (1 - fall);
			if (next < 0.01) this.highlights.delete(name);
			else this.highlights.set(name, next);
		}
	}

	private isClickable(hover: Hover | null) {
		return hover?.kind === "airport" || hover?.kind === "route" || (hover?.kind === "country" && VISITED.has(hover.name));
	}


	/** The offset from the cursor to the point `along` a path, taken to the nearest world copy. */
	private offsetFrom(along: number, path: Parameters<typeof samplePath>[0], layout: Layout) {
		const { pointer } = this.engine;
		samplePath(path, along, this.scratch);

		let dx = this.scratch.x - pointer.x;
		dx = ((((dx + layout.worldWidth / 2) % layout.worldWidth) + layout.worldWidth) % layout.worldWidth) - layout.worldWidth / 2;
		return { dx, dy: this.scratch.y - pointer.y };
	}

	/** Point-in-polygon on detailed outlines is expensive, so the country is only looked up again when the cursor or the view changed. */
	private landIsStale(layout: Layout) {
		const { x, y } = this.engine.pointer;
		const stale = layout !== this.landLayout || x !== this.landX || y !== this.landY;
		// while the camera is flying nothing is being pointed at
		return stale && !this.moving;
	}

	private landLayout: Layout | null = null;
	private landX = NaN;
	private landY = NaN;
	private land: Hover | null = null;

	private resolveHover(layout: Layout, testLand = true): Hover | null {
		const { x, y } = this.engine.pointer;
		const { routePaths, planeSystem } = this.engine;
		const { worldWidth } = layout;

		let best: Hover | null = null;
		let bestDistance = AIRPORT_REACH;
		for (const [iata, airport] of AIRPORTS_LIST) {
			const [ax, ay] = layout.project(airport.lon, airport.lat);
			if (Math.abs(ay - y) > AIRPORT_REACH) continue;
			forEachWorldCopy(layout, ax, 0, (px) => {
				const d = Math.hypot(px - x, ay - y);
				if (d < bestDistance) {
					bestDistance = d;
					best = { kind: "airport", iata };
				}
			});
		}
		if (best) return best;

		bestDistance = PLANE_REACH;
		for (const plane of planeSystem.planes) {
			if (plane.wait > 0 || plane.alpha < 0.3) continue;

			const path = routePaths[plane.route];
			const { dx, dy } = this.offsetFrom(planeAlong(path, plane), path, layout);
			const d = Math.hypot(dx, dy);
			if (d < bestDistance) {
				bestDistance = d;
				best = { kind: "route", route: plane.route };
			}
		}
		if (best) return best;

		bestDistance = ARC_REACH;
		routePaths.forEach((path, route) => {
			const { points } = path;
			for (let k = -1; k <= 1; k++) {
				const shift = k * worldWidth;
				for (let i = 0; i < points.length - 2; i += 2) {
					const ax = points[i] + shift;
					const bx = points[i + 2] + shift;
					if ((ax < x - ARC_REACH && bx < x - ARC_REACH) || (ax > x + ARC_REACH && bx > x + ARC_REACH)) continue;

					const d = distanceToSegment(x, y, ax, points[i + 1], bx, points[i + 3]);
					if (d < bestDistance) {
						bestDistance = d;
						best = { kind: "route", route };
					}
				}
			}
		});
		if (best) return best;

		if (testLand) {
			const [lon, lat] = layout.unproject(x, y);
			const country = countryAt(lon, lat, hasCountryDetail() && layout.scale > DETAIL_SCALE);
			this.land = country ? { kind: "country", name: country.name } : null;
			this.landLayout = layout;
			this.landX = x;
			this.landY = y;
		}
		return this.land;
	}


	private syncTooltip() {
		const hover = this.hover;
		if (!hover || this.drag?.moved) {
			if (this.tooltip) this.tooltip.style.opacity = "0";
			return;
		}

		if (!this.tooltip || !this.tipRoot) {
			// a plain box that's only moved and shown from here; the card in it is React (`HoverTip`)
			const element = document.createElement("div");
			Object.assign(element.style, {
				position: "fixed",
				left: "0",
				top: "0",
				zIndex: "9000",
				pointerEvents: "none",
				opacity: "0",
				transition: "opacity 120ms",
			});
			document.body.appendChild(element);
			this.tooltip = element;
			this.tipRoot = createRoot(element);
		}

		const tip = this.tooltip;
		const key = keyOf(hover);
		if (tip.dataset.key !== key) {
			tip.dataset.key = key;
			// rendered now, so it can be measured below
			flushSync(() => this.tipRoot!.render(createElement(HoverTip, { target: hover })));
		}

		const gap = 16;
		const width = tip.offsetWidth;
		const height = tip.offsetHeight;
		const { x, y } = this.client;

		const left = x + gap + width > window.innerWidth - 8 ? x - gap - width : x + gap;
		const top = y + gap + height > window.innerHeight - 8 ? y - gap - height : y + gap;
		tip.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
		tip.style.opacity = "1";
	}


	private freeArea(width: number, height: number) {
		const rects = this.engine.contentRects;
		const edge = rects.reduce((max, r) => Math.max(max, r.x + r.width), 0);
		const minWidth = width * 0.4;

		return {
			left: Math.min(edge + 32, width - minWidth),
			right: width - 32,
			top: 48,
			bottom: height - 48,
		};
	}

	private freeRegion(frame: Frame) {
		return this.freeArea(frame.width, frame.height);
	}

	private flyToFocus(focus: Focus) {
		const frame = this.frame;
		if (!frame) return;

		if (focus.kind === "airport") {
			this.flyToAirport(focus.iata, frame);
		} else if (focus.kind === "route") {
			const route = ROUTES[focus.route];
			const [a, b] = [AIRPORTS[route.from], AIRPORTS[route.to]];
			this.bringIntoView(frame, [[a.lon, a.lat], [b.lon, b.lat]]);
		} else {
			const bounds = focusBoundsOf(focus.name);
			if (bounds) this.camera.fit(frame, bounds, this.freeRegion(frame), this.params.focusFill, this.params.focusMaxZoom);
		}
		this.poke();
	}

	/**
	 * An airport and where its routes go. Airports further than `clusterReach` degrees are left out of the framing, or a far
	 * one (Tokyo from San Francisco) would zoom out to the world.
	 */
	private flyToAirport(iata: string, frame: Frame) {
		const origin = AIRPORTS[iata];
		const reach = (this.params.clusterReach * Math.PI) / 180;
		const here: [number, number] = [origin.lon, origin.lat];

		const points: Array<[number, number]> = [here];
		const seen = new Set([iata]);
		for (const i of routesOfAirport[iata] ?? []) {
			const other = ROUTES[i].from === iata ? ROUTES[i].to : ROUTES[i].from;
			if (seen.has(other)) continue;
			seen.add(other);

			const { lon, lat } = AIRPORTS[other];
			if (geoDistance(here, [lon, lat]) <= reach) points.push([lon, lat]);
		}

		this.bringIntoView(frame, points);
	}

	/** Brings places into view only if they aren't already on screen in the free area; otherwise frames them. */
	private bringIntoView(frame: Frame, points: Array<[number, number]>) {
		const [first] = points;
		const region = this.freeRegion(frame);
		const inside = points.every(([lon, lat]) => {
			const [x, y] = this.camera.screenOf(frame, lon, lat);
			return x >= region.left && x <= region.right && y >= region.top && y <= region.bottom;
		});

		if (points.length === 1) {
			if (!inside) this.camera.centerOn(frame, first[0], first[1], region);
			return;
		}

		// their bounds, with longitudes taken around the first one's so a route over the dateline isn't the width of the world
		let west = first[0];
		let east = first[0];
		let south = first[1];
		let north = first[1];
		for (const [lon, lat] of points) {
			let x = lon;
			while (x - first[0] > 180) x -= 360;
			while (x - first[0] < -180) x += 360;
			west = Math.min(west, x);
			east = Math.max(east, x);
			south = Math.min(south, lat);
			north = Math.max(north, lat);
		}

		const scale = this.camera.scaleAt(frame, this.camera.target.z);
		const taken = Math.max(
			(((east - west) * Math.PI) / 180 * scale) / (region.right - region.left),
			((mercatorY(north) - mercatorY(south)) * scale) / (region.bottom - region.top),
		);
		if (inside && taken >= 0.4) return;

		this.camera.fit(frame, [[west, south], [east, north]], region, this.params.focusFill, this.params.airportMaxZoom);
	}

	private readonly onPlace = (next: Place | null) => {
		const { frame } = this;
		if (!this.enabled || !frame) return;

		if (next) {
			const anchor = placeAnchor(frame.width, frame.height);
			if (!anchor) return;

			this.returnTo ??= { ...this.camera.target };
			this.place = next;
			this.shown = next;
			this.flightRate = this.params.placeSmoothing;
			this.camera.frameOn(frame, next.lon, next.lat, Math.log(this.params.placeZoom), anchor);
		} else {
			this.place = null;
			if (this.returnTo) {
				const { lon, y, z } = this.returnTo;
				this.returnTo = null;
				this.flightRate = this.params.placeSmoothing;
				this.camera.flyTo(frame, lon, y, z);
			}
		}
		this.poke();
	};

	private drawPlace(ctx: CanvasRenderingContext2D, layout: Layout) {
		const place = this.shown;
		if (!place || this.placeFade < 0.01) return;

		const { dpr } = layout;
		const { airportColor, planeColor } = this.engine.params;
		const [x, y] = layout.project(place.lon, place.lat);
		const fade = this.placeFade;
		const phase = (this.engine.clock % PLACE_PULSE) / PLACE_PULSE;

		const core = Math.round(6 * dpr);
		const ring = Math.round((8 + phase * 30) * dpr);
		const line = Math.max(1, Math.round(dpr));

		this.fontFamily ||= getComputedStyle(this.container).fontFamily;
		ctx.font = `${Math.round(13 * dpr)}px ${this.fontFamily}`;
		ctx.textBaseline = "middle";
		const labelWidth = ctx.measureText(place.label).width / dpr;

		forEachWorldCopy(layout, x, 160, (px) => {
			const cx = Math.round(px * dpr);
			const cy = Math.round(y * dpr);

			ctx.strokeStyle = airportColor;
			ctx.lineWidth = line;
			ctx.globalAlpha = fade * (1 - phase) * 0.7;
			ctx.strokeRect(cx - Math.round(ring / 2) + 0.5, cy - Math.round(ring / 2) + 0.5, ring, ring);

			ctx.globalAlpha = fade;
			ctx.fillStyle = planeColor;
			ctx.fillRect(cx - Math.round(core / 2), cy - Math.round(core / 2), core, core);

			const right = px + 16 + labelWidth + 12 < layout.width;
			ctx.textAlign = right ? "left" : "right";
			ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
			ctx.shadowBlur = 6 * dpr;
			ctx.fillText(place.label, cx + (right ? 16 : -16) * dpr, cy);
			ctx.shadowBlur = 0;
		});

		ctx.globalAlpha = 1;
	}

	private readonly onFocus = (next: Focus | null) => {
		if (next) {
			this.flyToFocus(next);
		} else {
			// dropping the focus by zooming back out leaves the camera alone; any other way out flies home
			if (!this.keepCamera && this.frame) {
				this.camera.flyTo(this.frame, this.frame.home.lon, this.frame.home.y, 0);
			}
		}
		this.keepCamera = false;
		this.poke();
	};

	private dropFocus() {
		if (!getFocus()) return;
		this.keepCamera = true;
		clearFocus();
	}

	private reset() {
		this.hover = null;
		this.hoverKey = "";
		this.drag = null;
		this.highlights.clear();
		this.fade.fill(1);
		this.add.fill(0);
		if (this.frame) this.camera.reset(this.frame);
		this.place = null;
		this.shown = null;
		this.placeFade = 0;
		this.returnTo = null;
		this.flightRate = null;
		this.container.style.cursor = "";
		if (this.tooltip) this.tooltip.style.opacity = "0";
		this.keepCamera = true;
		clearFocus();
	}

	private async loadDetail() {
		if (this.detailRequested) return;
		this.detailRequested = true;

		const [land, countries] = await Promise.all([
			import("world-atlas/land-50m.json"),
			import("world-atlas/countries-50m.json"),
		]);

		setLandDetail(land.default);
		setCountryDetail(countries.default);

		// only a view that's close enough to use them needs to be drawn again
		if ((this.engine.currentLayout?.scale ?? 0) > DETAIL_SCALE) this.engine.invalidate();
		this.poke();
	}


	private localPoint(event: { clientX: number; clientY: number }) {
		const rect = this.container.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	private readonly onPointerDown = (event: PointerEvent) => {
		if (!this.enabled || this.paused || event.button !== 0 || event.pointerType === "touch") return;

		this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
		this.container.setPointerCapture(event.pointerId);
	};

	private readonly onPointerMove = (event: PointerEvent) => {
		if (event.pointerType === "touch") return;

		this.overMap = true;
		this.client.x = event.clientX;
		this.client.y = event.clientY;

		const drag = this.drag;
		if (!drag || drag.id !== event.pointerId || !this.frame) {
			this.poke();
			return;
		}

		if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_THRESHOLD) {
			drag.moved = true;
			document.body.style.userSelect = "none";
			this.container.style.cursor = "grabbing";
		}

		if (drag.moved) {
			this.camera.panBy(this.frame, event.clientX - drag.x, event.clientY - drag.y);
			this.poke();
		}
		drag.x = event.clientX;
		drag.y = event.clientY;
	};

	private readonly onPointerUp = (event: PointerEvent) => {
		const drag = this.drag;
		if (!drag || drag.id !== event.pointerId) return;

		this.drag = null;
		document.body.style.userSelect = "";
		if (this.container.hasPointerCapture(event.pointerId)) this.container.releasePointerCapture(event.pointerId);
		this.container.style.cursor = this.isClickable(this.hover) ? "pointer" : "";

		if (!drag.moved && event.type === "pointerup" && this.engine.currentLayout) {
			const point = this.localPoint(event);
			if (this.overContent(point.x, point.y)) return;

			this.engine.pointer.x = point.x;
			this.engine.pointer.y = point.y;
			this.click(this.resolveHover(this.engine.currentLayout));
		}
	};

	private readonly onPointerLeave = () => {
		if (this.drag) return;
		this.overMap = false;
		this.hover = null;
	};

	private click(hover: Hover | null) {
		if (hover?.kind === "airport") {
			setFocus({ kind: "airport", iata: hover.iata });
		} else if (hover?.kind === "route") {
			// a plane stands for its route, so clicking one is clicking the arc
			setFocus({ kind: "route", route: hover.route });
		} else if (hover?.kind === "country") {
			if (VISITED.has(hover.name)) setFocus({ kind: "country", name: hover.name });
		} else if (!hover && getFocus()) {
			clearFocus();
		}
	}

	private readonly onWheel = (event: WheelEvent) => {
		if (!this.enabled || this.paused || !this.frame) return;
		event.preventDefault();

		// lines and pages (some mice) are bigger steps than pixels; a pinch on a trackpad is a wheel with ctrl held
		const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
		const speed = (event.ctrlKey ? 0.01 : 0.0015) * this.params.zoomSpeed;
		const factor = Math.exp(-event.deltaY * unit * speed);

		const point = this.localPoint(event);
		this.camera.zoomAt(this.frame, point.x, point.y, factor);
		// Pan and zoom keep the focus; zooming all the way back out is the world again, so nothing is left to focus.
		if (this.camera.target.z < 0.02) this.dropFocus();
		this.poke();
	};

	private readonly onKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !getFocus() || this.suspended()) return;
		clearFocus();
	};
}
