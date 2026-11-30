import { fitScale, latFromMercator, MERCATOR_RANGE, mercatorY } from "../geo";

const RAD = Math.PI / 180;

/** Where the camera is: longitude in degrees (not wrapped), Mercator y, and the log of the zoom (0 is the default view). */
export type CameraState = { lon: number; y: number; z: number };

export type Frame = {
	width: number;
	height: number;
	/** pixels per radian at zoom 1 */
	unit: number;
	home: { lon: number; y: number };
	/** css pixels from the left where the area free of the page's content starts (the map's edge may sit behind the content) */
	freeLeft: number;
};

export const wrap180 = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

const smoothstep = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return x * x * (3 - 2 * x);
};

export const frameOf = (
	width: number,
	height: number,
	zoom: number,
	centerLon: number,
	centerLat: number,
	freeLeft = 0,
): Frame => ({
	width,
	height,
	unit: fitScale(width, height) * zoom,
	home: { lon: centerLon, y: mercatorY(centerLat) },
	freeLeft,
});

/**
 * A camera over the map: a position that eases toward a target, in Mercator terms. Zoom 1 is the default view and the
 * furthest out; near it the camera is pulled back to the default center, so zooming all the way out lands exactly on the
 * view the page started with.
 */
export class Camera {
	cur: CameraState = { lon: 0, y: 0, z: 0 };
	target: CameraState = { lon: 0, y: 0, z: 0 };
	maxZoom = 40;
	wrapMargin = 20;

	reset(frame: Frame) {
		this.cur = { lon: frame.home.lon, y: frame.home.y, z: 0 };
		this.target = { ...this.cur };
	}

	get zoom() {
		return Math.exp(this.cur.z);
	}

	get lat() {
		return latFromMercator(this.cur.y);
	}

	scaleAt(frame: Frame, z: number) {
		return frame.unit * Math.exp(z);
	}

	/**
	 * No further out than the default, nothing past the poles, no going round the world (the view may pass the antimeridian
	 * by `wrapMargin` degrees, measured at the left of the free area and the screen's right edge), and home near zoom 1.
	 */
	private constrain(state: CameraState, frame: Frame) {
		state.z = Math.min(Math.log(this.maxZoom), Math.max(0, state.z));

		const scale = this.scaleAt(frame, state.z);
		// 0 at the default zoom, 1 from a little way in
		const free = smoothstep((Math.exp(state.z) - 1) / 0.25);

		const perDegree = scale * RAD;
		const west = -180 - this.wrapMargin + (frame.width / 2 - frame.freeLeft) / perDegree;
		const east = 180 + this.wrapMargin - frame.width / 2 / perDegree;
		// the default view is always allowed, whatever it is
		const lowLon = Math.min(west, frame.home.lon);
		const highLon = Math.max(east, frame.home.lon);

		const lon = frame.home.lon + (state.lon - frame.home.lon) * free;
		state.lon = Math.min(highLon, Math.max(lowLon, lon));

		const half = frame.height / 2 / scale;
		const low = Math.min(MERCATOR_RANGE.min + half, frame.home.y);
		const high = Math.max(MERCATOR_RANGE.max - half, frame.home.y);
		const y = frame.home.y + (state.y - frame.home.y) * free;
		state.y = Math.min(high, Math.max(low, y));
	}

	panBy(frame: Frame, dx: number, dy: number) {
		const scale = this.scaleAt(frame, this.target.z);
		this.target.lon -= dx / scale / RAD;
		this.target.y += dy / scale;
		this.constrain(this.target, frame);

		this.cur.lon = this.target.lon;
		this.cur.y = this.target.y;
		this.cur.z = this.target.z;
	}

	zoomAt(frame: Frame, x: number, y: number, factor: number) {
		const before = this.scaleAt(frame, this.target.z);
		const lon = this.target.lon + (x - frame.width / 2) / before / RAD;
		const merc = this.target.y - (y - frame.height / 2) / before;

		this.target.z += Math.log(factor);
		this.target.z = Math.min(Math.log(this.maxZoom), Math.max(0, this.target.z));

		const after = this.scaleAt(frame, this.target.z);
		this.target.lon = lon - (x - frame.width / 2) / after / RAD;
		this.target.y = merc + (y - frame.height / 2) / after;
		this.constrain(this.target, frame);
	}

	flyTo(frame: Frame, lon: number, y: number, z: number) {
		this.target = { lon, y, z };
		this.constrain(this.target, frame);
	}

	/** Eases toward the target; returns whether it's still moving. `rate` is per second; no `dt` snaps. */
	update(frame: Frame, dt: number, rate: number, snap: boolean) {
		// the default can change under it, and it follows when it's at the default view
		this.constrain(this.target, frame);

		const t = snap ? 1 : 1 - Math.exp(-dt * rate);
		const { cur, target } = this;

		cur.lon += (target.lon - cur.lon) * t;
		cur.y += (target.y - cur.y) * t;
		cur.z += (target.z - cur.z) * t;

		const scale = this.scaleAt(frame, cur.z);
		const settled =
			Math.abs(target.lon - cur.lon) * RAD * scale < 0.25 &&
			Math.abs(target.y - cur.y) * scale < 0.25 &&
			Math.abs(target.z - cur.z) < 0.002;

		if (settled) {
			cur.lon = target.lon;
			cur.y = target.y;
			cur.z = target.z;
		}

		return !settled;
	}

	/** Where a place is on screen, for the view the camera is headed to (the nearest copy of the world to it). */
	screenOf(frame: Frame, lon: number, lat: number): [x: number, y: number] {
		const { target } = this;
		const scale = this.scaleAt(frame, target.z);
		const wrapped = lon + 360 * Math.round((target.lon - lon) / 360);

		return [
			frame.width / 2 + scale * (wrapped - target.lon) * RAD,
			frame.height / 2 - scale * (mercatorY(lat) - target.y),
		];
	}

	centerOn(frame: Frame, lon: number, lat: number, region: { left: number; right: number; top: number; bottom: number }) {
		const scale = this.scaleAt(frame, this.target.z);
		const cx = (region.left + region.right) / 2;
		const cy = (region.top + region.bottom) / 2;

		this.flyTo(
			frame,
			lon - (cx - frame.width / 2) / scale / RAD,
			mercatorY(lat) - (frame.height / 2 - cy) / scale,
			this.target.z,
		);
	}

	/** Flies to zoom `z` with a place at a point of the screen (the nearest copy of the world to where the camera is). */
	frameOn(frame: Frame, lon: number, lat: number, z: number, at: { x: number; y: number }) {
		const scale = this.scaleAt(frame, z);
		const near = lon + 360 * Math.round((this.cur.lon - lon) / 360);

		this.flyTo(
			frame,
			near - (at.x - frame.width / 2) / scale / RAD,
			mercatorY(lat) - (frame.height / 2 - at.y) / scale,
			z,
		);
	}

	/** The target that frames [[west, south], [east, north]] (east above west) in a region of the box, as a fraction `fill` of it. */
	fit(
		frame: Frame,
		bounds: [[number, number], [number, number]],
		region: { left: number; right: number; top: number; bottom: number },
		fill: number,
		maxZoom: number,
	) {
		const [[w, s], [e, n]] = bounds;
		const bw = Math.max((e - w) * RAD, 1e-4);
		const bh = Math.max(mercatorY(n) - mercatorY(s), 1e-4);

		const regionW = region.right - region.left;
		const regionH = region.bottom - region.top;
		const scale = Math.min((regionW * fill) / bw, (regionH * fill) / bh);

		const z = Math.min(Math.log(maxZoom), Math.max(0, Math.log(scale / frame.unit)));
		const used = this.scaleAt(frame, z);

		const regionCx = (region.left + region.right) / 2;
		const regionCy = (region.top + region.bottom) / 2;
		const lon = (w + e) / 2 - (regionCx - frame.width / 2) / used / RAD;
		const y = (mercatorY(s) + mercatorY(n)) / 2 - (frame.height / 2 - regionCy) / used;

		this.flyTo(frame, lon, y, z);
	}
}
