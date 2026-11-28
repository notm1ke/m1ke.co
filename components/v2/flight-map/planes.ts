import { AIRPORTS, ROUTES } from "./data";
import { greatCircle, type Layout } from "./geo";
import type { MapParams } from "./params";

/** A route as a polyline in screen space: all the plane animation knows about a route, so flown tracks can replace the great circles later. */
export type RoutePath = {
	from: string;
	to: string;
	count: number;
	/** x, y pairs in css pixels, longitude unwrapped (so it can run past the map's edge) */
	points: Float32Array;
	distance: Float32Array;
	length: number;
};

export const buildRoutePaths = (layout: Layout): RoutePath[] =>
	ROUTES.map((route) => {
		const a = AIRPORTS[route.from];
		const b = AIRPORTS[route.to];
		const arc = greatCircle([a.lon, a.lat], [b.lon, b.lat]);

		const points = new Float32Array(arc.length * 2);
		const distance = new Float32Array(arc.length);

		arc.forEach(([lon, lat], i) => {
			const [x, y] = layout.project(lon, lat);
			points[i * 2] = x;
			points[i * 2 + 1] = y;

			if (i > 0) {
				distance[i] =
					distance[i - 1] + Math.hypot(x - points[i * 2 - 2], y - points[i * 2 - 1]);
			}
		});

		return {
			from: route.from,
			to: route.to,
			count: route.count,
			points,
			distance,
			length: distance[arc.length - 1],
		};
	});

export type Sample = { x: number; y: number; /** direction of travel on screen, radians */ heading: number };

/** The point `along` pixels from the start of the path (clamped), and which way the path is heading there. */
export const samplePath = (path: RoutePath, along: number, out: Sample): Sample => {
	const { distance, points } = path;
	const last = distance.length - 1;
	const d = Math.min(Math.max(along, 0), path.length);

	let lo = 0;
	let hi = last;
	while (hi - lo > 1) {
		const mid = (lo + hi) >> 1;
		if (distance[mid] <= d) lo = mid;
		else hi = mid;
	}

	const span = distance[hi] - distance[lo] || 1;
	const f = (d - distance[lo]) / span;
	const dx = points[hi * 2] - points[lo * 2];
	const dy = points[hi * 2 + 1] - points[lo * 2 + 1];

	out.x = points[lo * 2] + dx * f;
	out.y = points[lo * 2 + 1] + dy * f;
	out.heading = Math.atan2(dy, dx);
	return out;
};

export type Plane = {
	route: number;
	reverse: boolean;
	/** how far along, 0 to 1 (a fraction, so a resize doesn't move it) */
	progress: number;
	wait: number;
	pace: number;
	alpha: number;
};

/** How far along its path (in pixels, from the path's start) a plane is: a plane flying a route backwards counts from the other end. */
export const planeAlong = (path: RoutePath, plane: Plane) =>
	plane.reverse ? path.length - plane.progress * path.length : plane.progress * path.length;

/** When an airport last saw a plane leave or arrive, in engine seconds. The map pulses it. */
export type Pulses = Map<string, number>;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export class PlaneSystem {
	planes: Plane[] = [];
	pulses: Pulses = new Map();

	private weights = ROUTES.map((route) => Math.sqrt(route.count));
	private totalWeight = this.weights.reduce((sum, w) => sum + w, 0);

	private pickRoute(busy: Set<number>) {
		for (let attempt = 0; attempt < 8; attempt++) {
			let roll = Math.random() * this.totalWeight;
			for (let i = 0; i < this.weights.length; i++) {
				roll -= this.weights[i];
				if (roll <= 0) {
					if (!busy.has(i)) return i;
					break;
				}
			}
		}

		return Math.floor(Math.random() * ROUTES.length);
	}

	private launch(plane: Plane, busy: Set<number>, wait: number) {
		plane.route = this.pickRoute(busy);
		plane.reverse = Math.random() < 0.5;
		plane.progress = 0;
		plane.pace = rand(0.85, 1.2);
		plane.wait = wait;
		plane.alpha = 0;
		busy.add(plane.route);
	}

	/** `pace` is an optional extra say in each plane's speed (1 is normal), so something outside, like the cursor, can slow one. */
	step(
		dt: number,
		time: number,
		paths: RoutePath[],
		params: MapParams,
		pace?: (plane: Plane, index: number, dt: number) => number,
	) {
		const busy = new Set(this.planes.map((p) => p.route));

		while (this.planes.length < params.planeCount) {
			const plane: Plane = { route: 0, reverse: false, progress: 0, wait: 0, pace: 1, alpha: 0 };
			this.launch(plane, busy, rand(0, 4));
			this.planes.push(plane);
		}
		if (this.planes.length > params.planeCount) this.planes.length = params.planeCount;

		for (let index = 0; index < this.planes.length; index++) {
			const plane = this.planes[index];

			if (plane.wait > 0) {
				plane.wait -= dt;
				if (plane.wait <= 0) this.pulse(paths[plane.route], plane, "from", time);
				continue;
			}

			const path = paths[plane.route];
			const extra = pace ? pace(plane, index, dt) : 1;
			plane.progress += (dt * params.planeSpeed * plane.pace * extra) / Math.max(path.length, 1);
			plane.alpha = Math.min(1, plane.progress / 0.04, (1 - plane.progress) / 0.04);

			if (plane.progress >= 1) {
				this.pulse(path, plane, "to", time);
				busy.delete(plane.route);
				this.launch(plane, busy, rand(0.6, 4));
			}
		}
	}

	private pulse(path: RoutePath, plane: Plane, end: "from" | "to", time: number) {
		const forward = end === "from" ? !plane.reverse : plane.reverse;
		this.pulses.set(forward ? path.from : path.to, time);
	}
}
