"use client";

import { ArrowLeft, ArrowRight, ChevronUp } from "lucide-react";
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ScrollArea } from "~/components/ui/scroll-area";
import { ROUTES } from "../data";
import { Flag } from "./flag";
import {
	AIRPORT_INFO,
	airportsOfCountry,
	cityOf,
	count,
	countryLabel,
	duration,
	flightsOn,
	routeAverages,
	routesOfAirport,
	routesOfCountry,
} from "./info";
import { canGoBack, clearFocus, goBack, setFocus, setPreview, type Focus } from "./store";
import { TailNumber } from "./tail-number";

const ROWS = 12;
const FLIGHT_ROWS = 16;

const link =
	"underline decoration-purple-300/40 decoration-dotted underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200 focus-visible:text-purple-200 focus-visible:outline-none";

const Place: React.FC<{ iata: string }> = ({ iata }) => (
	<>
		{cityOf(iata)} <span className="text-gray-500">{iata.toLowerCase()}</span>
	</>
);

const arrow = "mx-1.5 inline-block size-3.5 align-[-2px] text-gray-500";

/** Back to the panel before this one; the world is one more click, or the only one when there's nothing before. */
const Back: React.FC = () => {
	const back = canGoBack();

	return (
		<div className="flex items-center gap-3">
			<button
				type="button"
				onClick={back ? goBack : clearFocus}
				className={`${link} inline-flex w-fit cursor-pointer items-center gap-1.5 text-left`}
			>
				<ArrowLeft aria-hidden className="size-3.5" />
				{back ? "back" : "world"}
			</button>
			{back && (
				<button type="button" onClick={clearFocus} className={`${link} cursor-pointer text-left text-gray-500`}>
					world
				</button>
			)}
		</div>
	);
};

/** One route in a list: pointing at it lights its arc on the map, clicking it focuses the route. */
const RouteRow: React.FC<{ index: number; children: React.ReactNode }> = ({ index, children }) => (
	<li>
		<button
			type="button"
			onClick={() => setFocus({ kind: "route", route: index })}
			onPointerEnter={() => setPreview(index)}
			onPointerLeave={() => setPreview(null)}
			onFocus={() => setPreview(index)}
			onBlur={() => setPreview(null)}
			className="flex w-full items-baseline justify-between gap-6 text-left transition-colors hover:text-purple-200 focus-visible:text-purple-200 focus-visible:outline-none"
		>
			<span>{children}</span>
			<span className="shrink-0 text-gray-500">{ROUTES[index].count}</span>
		</button>
	</li>
);

const GROW = { duration: 0.32, ease: [0.22, 1, 0.36, 1] } as const;

/**
 * A country's or airport's routes: the most flown few, and the rest behind "+ n more routes", which opens the whole list in
 * a scroll area as tall as the window allows, with a collapse button under it. (The page starts about 17rem from the top of the
 * window and the title above the list takes some more, hence the 18rem.) Opening and closing animate the box's height: the
 * box is pinned to its current height while the content changes, then eased to the new one, so the extra rows are uncovered
 * as it grows and covered as it shrinks.
 */
const RouteList: React.FC<{ routes: number[]; here: string | null }> = ({ routes, here }) => {
	// `open` is what was asked for and drives the buttons, so they change the moment one is pressed; `expanded` is what the
	// list is showing, which lags behind when closing (the rows stay until the box has shrunk over them)
	const [open, setOpen] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const box = useRef<HTMLDivElement>(null);
	const closedHeight = useRef(0);
	const busy = useRef(false);
	const refocus = useRef<"expand" | "collapse" | null>(null);
	const expandButton = useRef<HTMLButtonElement>(null);
	const collapseButton = useRef<HTMLButtonElement>(null);
	const reduceMotion = useReducedMotion();

	// the button that was pressed is replaced by the other one, so keyboard focus follows it
	useEffect(() => {
		if (refocus.current === "collapse") collapseButton.current?.focus();
		if (refocus.current === "expand") expandButton.current?.focus();
		refocus.current = null;
	}, [open]);

	const toggle = async (next: boolean) => {
		const el = box.current;
		if (!el || busy.current) return;
		busy.current = true;

		// a row being pointed at goes away without a pointer-leave
		setPreview(null);
		refocus.current = next ? "collapse" : "expand";

		const from = el.offsetHeight;
		const transition = reduceMotion ? { duration: 0 } : GROW;
		el.style.height = `${from}px`;
		el.style.overflow = "hidden";

		if (next) {
			closedHeight.current = from;
			flushSync(() => {
				setOpen(true);
				setExpanded(true);
			});

			// the height the open list wants, which the pinned box hides
			el.style.height = "auto";
			const to = el.offsetHeight;
			el.style.height = `${from}px`;
			await animate(el, { height: [from, to] }, transition);
		} else {
			flushSync(() => setOpen(false));
			el.querySelector("[data-slot=scroll-area-viewport]")?.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
			await animate(el, { height: [from, closedHeight.current] }, transition);
			flushSync(() => setExpanded(false));
		}

		el.style.height = "";
		el.style.overflow = "";
		busy.current = false;
	};

	const shown = expanded ? routes : routes.slice(0, ROWS);
	const hidden = routes.length - ROWS;

	const rows = (
		// room for the scrollbar, kept whenever the list can open so the counts don't move when it does
		<ul className={`flex flex-col gap-0.5 ${hidden > 0 ? "pr-3" : ""}`}>
			{shown.map((i) => {
				const route = ROUTES[i];

				return (
					<RouteRow key={i} index={i}>
						{here ? (
							<>
								{route.from === here ? <ArrowRight aria-label="to" className={arrow} /> : <ArrowLeft aria-label="from" className={arrow} />}
								<Place iata={route.from === here ? route.to : route.from} />
							</>
						) : (
							<>
								<Place iata={route.from} />
								<ArrowRight aria-label="to" className={arrow} />
								<Place iata={route.to} />
							</>
						)}
					</RouteRow>
				);
			})}
		</ul>
	);

	return (
		<>
			<div ref={box}>
				{expanded ? (
					// the page ignores the pointer so the map under it can be used; the list needs it to scroll
					<ScrollArea
						className="pointer-events-auto shrink-0"
						style={{ maxHeight: "calc(100dvh - 18rem)" }}
						viewportClassName="max-h-[inherit] overscroll-none"
						maskClassName="before:from-black/70 after:from-black/70"
					>
						{rows}
					</ScrollArea>
				) : (
					rows
				)}
			</div>

			{hidden > 0 && !open && (
				<button
					ref={expandButton}
					type="button"
					aria-expanded={false}
					onClick={() => void toggle(true)}
					className="w-fit cursor-pointer text-left text-gray-500 transition-colors hover:text-purple-200 focus-visible:text-purple-200 focus-visible:outline-none"
				>
					+ {count(hidden, "more route")}
				</button>
			)}

			{open && (
				<button
					ref={collapseButton}
					type="button"
					aria-expanded
					onClick={() => void toggle(false)}
					className={`${link} inline-flex w-fit cursor-pointer items-center gap-1.5 text-left`}
				>
					<ChevronUp aria-hidden className="size-3.5" />
					collapse
				</button>
			)}
		</>
	);
};

/** An end of a route in its heading: clicking it focuses that airport, listing everything that flies from it. */
const AirportLink: React.FC<{ iata: string }> = ({ iata }) => (
	<button
		type="button"
		onClick={() => setFocus({ kind: "airport", iata })}
		className={`${link} cursor-pointer text-left`}
	>
		{cityOf(iata)} <span className="font-normal text-gray-500">{iata.toLowerCase()}</span>
	</button>
);

const RoutePanel: React.FC<{ route: number }> = ({ route }) => {
	const { from, to, count: flights, flights: list } = ROUTES[route];
	const { miles, minutes } = routeAverages(route);

	const shown = list.slice(0, FLIGHT_ROWS);
	const hidden = list.length - shown.length;

	return (
		<div className="flex flex-col gap-3">
			<Back />

			<div>
				<h2 className="flex flex-wrap items-center gap-x-2 font-semibold text-white">
					<Flag name={AIRPORT_INFO[from]?.country ?? ""} />
					<AirportLink iata={from} />
					<ArrowRight aria-label="to" className="size-3.5 shrink-0 text-gray-500" />
					<Flag name={AIRPORT_INFO[to]?.country ?? ""} />
					<AirportLink iata={to} />
				</h2>
				<p className="text-gray-400">
					{count(flights, "flight")}
					{miles !== null && ` · ${Math.round(miles).toLocaleString("en-US")} mi`}
					{minutes !== null && ` · about ${duration(minutes)}`}
				</p>
			</div>

			<ul className="flex flex-col gap-0.5">
				{shown.map((flight, i) => (
					<li key={i} className="flex items-baseline justify-between gap-6">
						<span>{flight.aircraft ?? "unknown aircraft"}</span>
						{flight.tail && <TailNumber tail={flight.tail} className={`shrink-0 text-gray-500 ${link}`} />}
					</li>
				))}
			</ul>

			{hidden > 0 && <p className="text-gray-500">+ {count(hidden, "more flight")}</p>}
		</div>
	);
};

/** Replaces the page's content while the map is focused: a country's or airport's routes, most flown first, or a route's flights. */
export const FlightsPanel: React.FC<{ focus: Focus }> = ({ focus }) => {
	// a list row that was being pointed at when the panel changed won't get its pointer-leave
	useEffect(() => () => setPreview(null), []);

	if (focus.kind === "route") return <RoutePanel route={focus.route} />;

	const routes = focus.kind === "country" ? routesOfCountry(focus.name) : (routesOfAirport[focus.iata] ?? []);

	const sorted = [...routes].sort((a, b) => ROUTES[b].count - ROUTES[a].count);
	const title = focus.kind === "country" ? countryLabel(focus.name) : cityOf(focus.iata);
	const airports = focus.kind === "country" ? airportsOfCountry(focus.name).length : 0;

	return (
		<div className="flex flex-col gap-3">
			<Back />

			<div>
				<h2 className="flex items-center gap-2 font-semibold text-white">
					{focus.kind === "country" && <Flag name={focus.name} />}
					{title}
					{focus.kind === "airport" && <span className="ml-2 font-normal text-gray-500">{focus.iata.toLowerCase()}</span>}
				</h2>
				<p className="text-gray-400">
					{count(flightsOn(routes), "flight")} · {count(routes.length, "route")}
					{airports > 0 && ` · ${count(airports, "airport")}`}
				</p>
			</div>

			<RouteList routes={sorted} here={focus.kind === "airport" ? focus.iata : null} />
		</div>
	);
};
