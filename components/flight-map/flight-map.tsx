"use client";

import type { Camera, Hit, LonLat } from "dither-maps";
import { countryFocus, type ScrimLayer } from "dither-maps/features";
import {
	Beacons,
	Countries,
	Devtools,
	DitherMap,
	Flights,
	Scrim,
	Tooltip,
	heroHome,
	type DitherMapInstance,
} from "dither-maps/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AIRPORTS, ROUTES } from "./data";
import { airportsOfCountry, routesOfAirport, routesOfCountry, VISITED } from "./explore/info";
import { placeAnchor, subscribePlace, type Place } from "./explore/place";
import {
	clearFocus,
	getFocus,
	getPreview,
	setFocus,
	subscribeFocus,
	subscribePreview,
	useFocus,
	type Focus,
} from "./explore/store";
import { HoverTip, type TipTarget } from "./explore/tooltip";

export type FlightMapProps = {
	/** draw the dither on the GPU (WebGL 2); `false` forces the CPU version, which doesn't animate */
	gpu?: boolean;
	/** CSS selector for the content the map darkens behind (a soft vignette); matching elements are tracked as they resize */
	scrimSelector?: string;
};

const GLOW = 0.4;
/** while an airport or a route is focused: its routes are what the page is about then, so they can be brighter */
const FOCUS_GLOW = 0.7;
/** airports a focused one's routes go to count in framing it only within this many degrees (a far one would zoom out to the world) */
const CLUSTER_REACH = 60;
/** zoom a place (where a job was) is shown at, relative to the home view */
const PLACE_ZOOM = 6;

const SMOOTH = { easing: "smooth", rate: 10 } as const;
const PLACE_FLIGHT = { easing: "smooth", rate: 4 } as const;
/** framing keeps clear of the screen's right edge too; the scrim's padding (the content, top and bottom) is the map's own */
const FRAME_PADDING = { right: 32 };

const routeId = (index: number) => `${ROUTES[index].from}-${ROUTES[index].to}`;
const ROUTE_INDEX = new Map(ROUTES.map((_, i) => [routeId(i), i]));
const lonLat = (iata: string): LonLat => [AIRPORTS[iata].lon, AIRPORTS[iata].lat];

/** A map hit as what the page's tooltip and focus know about. */
const targetOf = (hit: Hit | null): TipTarget | null => {
	if (hit?.layer === "countries") return { kind: "country", name: hit.id };
	if (hit?.layer !== "flights") return null;
	if (hit.id.startsWith("airport:")) return { kind: "airport", iata: hit.id.slice("airport:".length) };
	const route = ROUTE_INDEX.get(hit.id.slice("route:".length));
	return route === undefined ? null : { kind: "route", route };
};

const isClickable = (target: TipTarget | null) =>
	target?.kind === "airport" || target?.kind === "route" || (target?.kind === "country" && VISITED.has(target.name));

/** The routes singled out: what's under the cursor, else a hovered list row, else the focus. */
const litRoutes = (hover: TipTarget | null, preview: number | null, focus: Focus | null) => {
	if (hover?.kind === "airport") return { routes: routesOfAirport[hover.iata] ?? [], glow: GLOW };
	if (hover?.kind === "route") return { routes: [hover.route], glow: GLOW };
	if (preview !== null) return { routes: [preview], glow: GLOW };
	if (focus?.kind === "route") return { routes: [focus.route], glow: FOCUS_GLOW };
	if (focus?.kind === "airport") return { routes: routesOfAirport[focus.iata] ?? [], glow: FOCUS_GLOW };
	if (focus?.kind === "country") return { routes: routesOfCountry(focus.name), glow: GLOW * 0.7 };
	return null;
};

/** Great-circle angle between two places, radians. */
const angleBetween = ([lon1, lat1]: LonLat, [lon2, lat2]: LonLat) => {
	const rad = Math.PI / 180;
	const a =
		Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
		Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
	return 2 * Math.asin(Math.min(1, Math.sqrt(a)));
};

const showDevtools = process.env.NEXT_PUBLIC_VERCEL_ENV !== "production";

/** A dialog over the page pauses the map, nothing more: the camera and the focus stay where they were. */
const dialogOpen = () => Boolean(document.querySelector('[role="dialog"]'));

const fine = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/** The world as a background that planes fly across along `data/routes.json`. It fills its parent, and listens to the cursor on the whole window. */
export const FlightMap: React.FC<FlightMapProps> = ({ gpu = true, scrimSelector = "[data-map-scrim]" }) => {
	const [map, setMap] = useState<DitherMapInstance | null>(null);
	const scrim = useRef<ScrimLayer>(null);
	// after a dialog closes, the map stays out of hover until the pointer moves: otherwise whatever happens to be under
	// it (from the click that closed the dialog, or from before Escape) would light up on its own
	const settling = useRef(false);
	const [hovered, setHovered] = useState<Hit | null>(null);
	const [place, setPlaceShown] = useState<Place | null>(null);
	const focus = useFocus();
	const preview = useSyncExternalStore(subscribePreview, getPreview, () => null);

	/** Mouse interaction only on fine pointers and a landscape screen; a phone just watches. */
	const enabled = () => {
		const layout = map?.currentLayout;
		return fine() && (!layout || layout.width / layout.height >= 0.9);
	};

	/** The vignette runs from the top left corner out to the far edge of the content, so that's the area. */
	const overContent = (x: number, y: number) =>
		(scrim.current?.contentRects ?? []).some((r) => x <= r.x + r.width && y <= r.y + r.height);

	const hover = targetOf(hovered);
	const lit = litRoutes(hover, preview, focus);
	const highlight = lit?.routes.map(routeId) ?? null;
	const countries = [hover?.kind === "country" ? hover.name : null, focus?.kind === "country" ? focus.name : null].filter(
		(name): name is string => name !== null,
	);

	useEffect(() => {
		let last = "";
		// capture, so it runs before the map's own window listener sees the same move; and only a real move, since the
		// browser can send one without any when the dialog leaves from under the pointer
		const onMove = (event: PointerEvent) => {
			const at = `${event.clientX},${event.clientY}`;
			if (at !== last) settling.current = false;
			last = at;
		};
		window.addEventListener("pointermove", onMove, { capture: true });
		return () => window.removeEventListener("pointermove", onMove, { capture: true });
	}, []);

	// focus: fly to what's focused, or home when it's dropped (unless it was dropped by zooming back out)
	const keepCamera = useRef(false);
	useEffect(() => {
		if (!map) return;

		/** Brings places into view only if they aren't already well in view in the free area; otherwise frames them. */
		const bring = (points: LonLat[]) =>
			points.length === 1
				? map.fitBounds(points, { singleZoom: "keep", ifNeeded: true, padding: FRAME_PADDING, ...SMOOTH })
				: map.fitBounds(points, { fill: 0.8, maxZoom: 5, ifNeeded: { minFill: 0.4 }, padding: FRAME_PADDING, ...SMOOTH });

		const flyTo = (next: Focus) => {
			if (next.kind === "route") {
				const route = ROUTES[next.route];
				bring([lonLat(route.from), lonLat(route.to)]);
			} else if (next.kind === "airport") {
				// the airport and where its routes go, leaving out the far ones
				const here = lonLat(next.iata);
				const reach = (CLUSTER_REACH * Math.PI) / 180;
				const others = new Set(
					(routesOfAirport[next.iata] ?? []).map((i) => (ROUTES[i].from === next.iata ? ROUTES[i].to : ROUTES[i].from)),
				);
				others.delete(next.iata);
				bring([here, ...[...others].map(lonLat).filter((point) => angleBetween(here, point) <= reach)]);
			} else {
				const points = countryFocus(next.name, airportsOfCountry(next.name).map(lonLat));
				if (points) map.fitBounds(points, { fill: 0.8, maxZoom: 10, padding: FRAME_PADDING, ...SMOOTH });
			}
		};

		const unsubscribe = subscribeFocus((next) => {
			if (next) flyTo(next);
			else if (!keepCamera.current) map.goHome(SMOOTH);
			keepCamera.current = false;
		});

		// pan and zoom keep the focus; zooming all the way back out is the world again, so nothing is left to focus
		const wrapper = map.canvas.parentElement!;
		const onWheel = () => {
			if (!getFocus() || map.destination.zoom >= map.minZoom * Math.exp(0.02)) return;
			keepCamera.current = true;
			clearFocus();
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && getFocus() && !dialogOpen()) clearFocus();
		};
		// after the map's own wheel handler on the canvas, so the zoom has been applied
		wrapper.addEventListener("wheel", onWheel);
		window.addEventListener("keydown", onKeyDown);

		return () => {
			unsubscribe();
			wrapper.removeEventListener("wheel", onWheel);
			window.removeEventListener("keydown", onKeyDown);
			keepCamera.current = true;
			clearFocus();
		};
	}, [map]);

	// a place the page points at (where a job was): flown to beside the dialog and marked, then back to where the camera was
	useEffect(() => {
		if (!map) return;
		let returnTo: Camera | null = null;

		const unsubscribe = subscribePlace((next) => {
			const layout = map.currentLayout;
			if (!layout || !enabled()) return;

			if (next) {
				const at = placeAnchor(layout.width, layout.height);
				if (!at) return;
				returnTo ??= { ...map.destination };
				setPlaceShown(next);
				map.flyTo({ zoom: map.home.zoom * PLACE_ZOOM, centerLon: next.lon, centerLat: next.lat }, { at, ...PLACE_FLIGHT });
			} else {
				setPlaceShown(null);
				if (returnTo) map.flyTo(returnTo, PLACE_FLIGHT);
				returnTo = null;
			}
		});

		// a screen that stops being interactive (a phone's rotation, a narrowed window) is the world again, at once
		let was = enabled();
		const check = () => {
			const now = enabled();
			if (now === was) return;
			was = now;
			if (now) return;
			returnTo = null;
			setPlaceShown(null);
			keepCamera.current = true;
			clearFocus();
			map.jumpTo(map.home);
		};
		const query = window.matchMedia("(hover: hover) and (pointer: fine)");
		query.addEventListener("change", check);
		window.addEventListener("resize", check);

		return () => {
			unsubscribe();
			query.removeEventListener("change", check);
			window.removeEventListener("resize", check);
		};
	}, [map]);

	return (
		<DitherMap
			ref={setMap}
			aria-hidden
			// the large viewport, so a phone's toolbar sliding away doesn't change the map's size (and rebuild it)
			className="inset-x-0 top-0 h-[100lvh]"
			style={{ position: "absolute" }}
			mapStyle="hero"
			background="#000000"
			home={heroHome}
			renderer={gpu ? "auto" : "cpu"}
			// the CPU dither can't keep up with animation, so without the GPU the map stands still
			freezeOnCpu
			detail="idle"
			minZoom="home"
			maxZoom={40}
			wrap={{ margin: 20 }}
			homeSnap
			interactive={{
				smoothing: 10,
				pinchSpeed: 0.01 / 0.0015,
				pointerTypes: ["mouse", "pen"],
				enabled,
				// over the page's content the map is just a backdrop, and a dialog pauses it
				ignore: (x, y) => {
					if (dialogOpen()) settling.current = true;
					return settling.current || overContent(x, y);
				},
				cursor: (hit) => isClickable(targetOf(hit)),
				// a drag keeps what was lit when it began: letting go of it would fade the country out as you pan, and light it again on release
				keepHoverWhileDragging: true,
				trackPointer: typeof window === "undefined" ? undefined : window,
				rehover: true,
			}}
			onHover={setHovered}
			onClick={(hit) => {
				const target = targetOf(hit);
				if (target?.kind === "airport") setFocus({ kind: "airport", iata: target.iata });
				// a plane stands for its route, so clicking one is clicking the arc
				else if (target?.kind === "route") setFocus({ kind: "route", route: target.route });
				else if (target?.kind === "country") {
					if (VISITED.has(target.name)) setFocus({ kind: "country", name: target.name });
				} else if (!hit && getFocus()) clearFocus();
			}}
		>
			<Beacons
				beacons={place ? [{ id: "place", lon: place.lon, lat: place.lat, label: place.label }] : []}
				color="#f3eeff"
				ringColor="#d8ccff"
				fade={{ in: 3, out: 8, curve: "exp" }}
			/>
			<Countries highlight={countries} fade={{ in: 14, out: 8, curve: "exp" }} detail="idle" />
			<Flights
				airports={AIRPORTS}
				routes={ROUTES}
				highlight={highlight}
				glow={lit?.glow ?? GLOW}
				pointerEmphasis={{ reach: 90, slow: 0.75, nudge: 5, routeGlow: GLOW }}
				planeHitRadius={16}
			/>
			{/* dims everything under the content, planes and arcs included, so nothing bright cuts across the text */}
			<Scrim ref={scrim} target={scrimSelector} padding={{ top: 48, right: 0, bottom: 48 }} />
			<Tooltip layer={["flights", "countries"]} unstyled className="z-[9000]">
				{(hit) => {
					const target = targetOf(hit);
					return target && <HoverTip target={target} />;
				}}
			</Tooltip>
			{showDevtools && <Devtools corner="top-right" />}
		</DitherMap>
	);
};
