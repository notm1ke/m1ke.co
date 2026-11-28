import routesData from "./data/routes.json";

export type Airport = { lon: number; lat: number };
/** One flight on a route: what flew it and how far and long it was. No dates, on purpose. */
export type RouteFlight = { aircraft: string | null; tail: string | null; km: number | null; minutes: number | null };
export type RouteData = {
	from: string;
	to: string;
	/** flights on it, both ways */
	count: number;
	flights: RouteFlight[];
};

/** Routes and airports for the map. Edited by hand: one entry per route (both directions folded together, airports sorted alphabetically), with each flight as aircraft, tail, km and minutes. */
export const AIRPORTS = routesData.airports as Record<string, Airport>;
export const ROUTES = routesData.routes as RouteData[];
