import { AIRPORTS, ROUTES } from "../data";

/** What the map knows about the places in the flight data, by hand for now. The country is the name `world-atlas` uses. */
const US = "United States of America";

export const AIRPORT_INFO: Record<string, { city: string; country: string }> = {
	ATL: { city: "atlanta", country: US },
	BDL: { city: "hartford", country: US },
	BOS: { city: "boston", country: US },
	BUR: { city: "burbank", country: US },
	CLE: { city: "cleveland", country: US },
	CLT: { city: "charlotte", country: US },
	CUN: { city: "cancun", country: "Mexico" },
	DCA: { city: "washington dc", country: US },
	DEN: { city: "denver", country: US },
	DFW: { city: "dallas", country: US },
	EWR: { city: "newark", country: US },
	FLL: { city: "fort lauderdale", country: US },
	HVN: { city: "new haven", country: US },
	IAD: { city: "washington dc", country: US },
	IAH: { city: "houston", country: US },
	IST: { city: "istanbul", country: "Turkey" },
	JFK: { city: "new york", country: US },
	LAX: { city: "los angeles", country: US },
	LGA: { city: "new york", country: US },
	LWO: { city: "lviv", country: "Ukraine" },
	MCO: { city: "orlando", country: US },
	MYR: { city: "myrtle beach", country: US },
	NRT: { city: "tokyo", country: "Japan" },
	OKC: { city: "oklahoma city", country: US },
	ORD: { city: "chicago", country: US },
	PRN: { city: "pristina", country: "Kosovo" },
	PUJ: { city: "punta cana", country: "Dominican Rep." },
	RIC: { city: "richmond", country: US },
	SAN: { city: "san diego", country: US },
	SFO: { city: "san francisco", country: US },
	SJC: { city: "san jose", country: US },
	XNA: { city: "northwest arkansas", country: US },
	YUL: { city: "montreal", country: "Canada" },
	YYZ: { city: "toronto", country: "Canada" },
	WAW: { city: "warsaw", country: "Poland" },
	ZRH: { city: "zurich", country: "Switzerland" },
};

export const cityOf = (iata: string) => AIRPORT_INFO[iata]?.city ?? iata.toLowerCase();

export const countryLabel = (name: string) => (name === US ? "united states" : name.toLowerCase());

/** Indices into `ROUTES`, which is also the order of the map's route paths. */
export const routesOfAirport: Record<string, number[]> = {};
ROUTES.forEach((route, i) => {
	(routesOfAirport[route.from] ??= []).push(i);
	(routesOfAirport[route.to] ??= []).push(i);
});

const routesByCountry = new Map<string, number[]>();
ROUTES.forEach((route, i) => {
	const countries = new Set([AIRPORT_INFO[route.from]?.country, AIRPORT_INFO[route.to]?.country]);
	for (const country of countries) {
		if (country) routesByCountry.set(country, [...(routesByCountry.get(country) ?? []), i]);
	}
});

export const routesOfCountry = (name: string) => routesByCountry.get(name) ?? [];

/** Countries with at least one flight: the only ones that can be focused. */
export const VISITED = new Set(routesByCountry.keys());

export const airportsOfCountry = (name: string) =>
	Object.keys(AIRPORTS).filter((iata) => AIRPORT_INFO[iata]?.country === name);

export const flightsOn = (routes: number[]) => routes.reduce((sum, i) => sum + ROUTES[i].count, 0);

export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

const MILES_PER_KM = 0.621371;

/** The usual distance (miles, from the data's km) and time (minutes) of a route. */
export const routeAverages = (route: number) => {
	const flights = ROUTES[route].flights;
	const mean = (values: Array<number | null>) => {
		const known = values.filter((v): v is number => v !== null);
		return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
	};

	const km = mean(flights.map((f) => f.km));

	return { miles: km === null ? null : km * MILES_PER_KM, minutes: mean(flights.map((f) => f.minutes)) };
};

export const duration = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(Math.round(minutes % 60)).padStart(2, "0")}m`;
