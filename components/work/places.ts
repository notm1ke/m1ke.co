import type { ExperiencePosition } from "./data";

export type Coords = [lon: number, lat: number];

/** Keyed by a position's `location`; a place that isn't here (like "Remote") has nowhere for the map to go. */
const PLACES: Record<string, Coords> = {
	"San Francisco, CA": [-122.4194, 37.7749],
	"Sunnyvale, CA": [-122.0363, 37.3688],
	"Bentonville, AR": [-94.2088, 36.3729],
	"Storrs, CT": [-72.2495, 41.8084],
};

export const coordsOf = (position: ExperiencePosition): Coords | null => PLACES[position.location] ?? null;
