"use client";

import { ArrowRight } from "lucide-react";
import { ROUTES } from "../data";
import { Flag } from "./flag";
import { AIRPORT_INFO, cityOf, countryLabel, flightsOn, routesOfAirport, routesOfCountry } from "./info";

export type TipTarget =
	| { kind: "airport"; iata: string }
	| { kind: "route"; route: number }
	| { kind: "country"; name: string };

/** The stripe down the card's edge, in the color of what it's about. */
const STRIPE = {
	airport: "#d8ccff",
	route: "#b19eef",
	visited: "#c084fc",
	plain: "#52525b",
};

const Line: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
	<span className="text-[11px] text-gray-500">
		{label}: <span className="font-medium text-gray-200">{children}</span>
	</span>
);

const Code: React.FC<{ iata: string }> = ({ iata }) => (
	<span className="flex items-center gap-1.5">
		<Flag name={AIRPORT_INFO[iata]?.country ?? ""} className="size-4" />
		<span className="font-bold text-gray-400">{iata}</span>
	</span>
);

/** The label that follows the cursor: skywatch's airspace card (a stripe, code and name on one line, muted detail), in this page's colors. The interaction renders it into a small root and only moves and shows it. */
export const HoverTip: React.FC<{ target: TipTarget }> = ({ target }) => {
	let stripe = STRIPE.plain;
	let body: React.ReactNode;

	if (target.kind === "airport") {
		const routes = routesOfAirport[target.iata] ?? [];
		const country = AIRPORT_INFO[target.iata]?.country;
		stripe = STRIPE.airport;
		body = (
			<>
				<div className="flex items-center gap-2 text-sm">
					<Code iata={target.iata} />
					<span className="truncate font-semibold text-gray-100">{cityOf(target.iata)}</span>
				</div>
				{country && <div className="text-xs text-gray-500">{countryLabel(country)}</div>}
				<div className="mt-0.5 flex gap-3">
					<Line label="flights">{flightsOn(routes)}</Line>
					<Line label="routes">{routes.length}</Line>
				</div>
				<div className="text-[11px] text-gray-500">click to explore</div>
			</>
		);
	} else if (target.kind === "route") {
		const route = ROUTES[target.route];
		stripe = STRIPE.route;
		body = (
			<>
				<div className="flex items-center gap-2 text-sm">
					<Code iata={route.from} />
					<ArrowRight aria-hidden className="size-3.5 shrink-0 text-gray-500" />
					<Code iata={route.to} />
				</div>
				<div className="flex items-center gap-1.5 text-xs text-gray-500">
					<span className="truncate">{cityOf(route.from)}</span>
					<ArrowRight aria-hidden className="size-3 shrink-0" />
					<span className="truncate">{cityOf(route.to)}</span>
				</div>
				<div className="mt-0.5 flex gap-3">
					<Line label="flights">{route.count}</Line>
				</div>
				<div className="text-[11px] text-gray-500">click for flights</div>
			</>
		);
	} else {
		const routes = routesOfCountry(target.name);
		const visited = routes.length > 0;
		stripe = visited ? STRIPE.visited : STRIPE.plain;
		body = (
			<>
				<div className="flex items-center gap-2 text-sm">
					<Flag name={target.name} className="size-4" />
					<span className="truncate font-semibold text-gray-100">{countryLabel(target.name)}</span>
				</div>
				{visited && (
					<div className="mt-0.5 flex items-center gap-3">
						<Line label="flights">{flightsOn(routes)}</Line>
						<Line label="routes">{routes.length}</Line>
					</div>
				)}
				{visited && <div className="text-[11px] text-gray-500">click to explore</div>}
			</>
		);
	}

	return (
		<div className="flex max-w-72 items-stretch overflow-hidden rounded-md border border-purple-400/25 bg-black/90 font-mono text-gray-200 lowercase shadow-xl shadow-black/60 backdrop-blur-md">
			<div className="w-1 shrink-0" style={{ background: stripe }} />
			<div className="grid min-w-0 gap-0.5 px-3 py-2">{body}</div>
		</div>
	);
};
