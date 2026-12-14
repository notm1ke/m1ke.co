"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { CompanyLogo } from "./company-logo";
import { DialogProjects } from "./dialog-projects/dialog-projects";
import { MorphingDialogClose, MorphingDialogTitle } from "./ui/morphing-dialog";
import { setPlace } from "./flight-map/explore/place";
import { ScrollArea } from "./ui/scroll-area";
import { BLURBS } from "./work-content";
import { lengthOf, month, newestFirst, projectsOfPosition, spanOf, yearsOf } from "./work-helpers";
import { coordsOf } from "~/components/work/places";
import { isIrregularEmployment, type ExperienceEntry, type ExperiencePosition } from "~/components/work/data";

const link =
	"underline decoration-purple-300/40 decoration-dotted underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200 focus-visible:text-purple-200 focus-visible:outline-none";

const prose = "text-[15px] leading-relaxed text-gray-300 sm:text-base";

const Description: React.FC<{ value: ExperiencePosition["description"] }> = ({ value }) => {
	if (!value) return null;

	if (Array.isArray(value)) {
		return (
			<ul className={`mt-4 list-disc space-y-3 pl-5 marker:text-purple-400/60 ${prose}`}>
				{value.map((line, i) => (
					<li key={i}>{line}</li>
				))}
			</ul>
		);
	}

	if (typeof value === "string") return <p className={`mt-4 ${prose}`}>{value.replaceAll("\t", "")}</p>;
	return <div className={`mt-4 ${prose}`}>{value}</div>;
};

type TabsProps = {
	positions: ExperiencePosition[];
	selected: number;
	onSelect: (index: number) => void;
	idPrefix: string;
};

const Tabs: React.FC<TabsProps> = ({ positions, selected, onSelect, idPrefix }) => {
	const list = useRef<HTMLDivElement>(null);
	const tabs = useRef<(HTMLButtonElement | null)[]>([]);

	const move = (index: number) => {
		onSelect(index);
		tabs.current[index]?.focus();
	};

	const nextFor = (key: string) => {
		const last = positions.length - 1;
		return {
			ArrowRight: selected === last ? 0 : selected + 1,
			ArrowLeft: selected === 0 ? last : selected - 1,
			Home: 0,
			End: last,
		}[key];
	};

	const onKeyDown = (event: React.KeyboardEvent) => {
		const next = nextFor(event.key);
		if (next === undefined) return;
		event.preventDefault();
		move(next);
	};

	// the dialog focuses its own box on open (and keeps focus there after clicks on plain content), so the arrows
	// switch roles from there too; Home/End are left to scroll the content
	useEffect(() => {
		const box = list.current?.closest<HTMLElement>('[role="dialog"]');
		if (!box) return;
		const handler = (event: KeyboardEvent) => {
			if (event.target !== box || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
			event.preventDefault();
			move(nextFor(event.key)!);
		};
		box.addEventListener("keydown", handler);
		return () => box.removeEventListener("keydown", handler);
	});

	return (
		<div ref={list} role="tablist" aria-label="roles" onKeyDown={onKeyDown} className="mt-4 flex gap-5">
			{positions.map((position, index) => {
				const active = index === selected;

				return (
					<button
						key={`${position.title}-${position.start}`}
						ref={(el) => {
							tabs.current[index] = el;
						}}
						type="button"
						role="tab"
						id={`${idPrefix}-tab-${index}`}
						aria-selected={active}
						aria-controls={`${idPrefix}-panel-${index}`}
						tabIndex={active ? 0 : -1}
						onClick={() => onSelect(index)}
						className={`-mb-px min-w-0 flex-1 cursor-pointer border-b-2 pb-3 text-left transition-colors focus-visible:outline-none focus-visible:text-purple-200 motion-reduce:transition-none ${
							active
								? "border-purple-300 text-gray-100"
								: "border-transparent text-gray-500 hover:text-gray-300"
						}`}
					>
						<span className="block truncate text-base">{yearsOf(position)}</span>
						<span className="block truncate text-xs lowercase">{position.title}</span>
					</button>
				);
			})}
		</div>
	);
};

const Panel: React.FC<{
	entry: ExperienceEntry;
	position: ExperiencePosition;
	index: number;
	active: boolean;
	showTitle: boolean;
	idPrefix: string;
}> = ({ entry, position, index, active, showTitle, idPrefix }) => {
	const projects = projectsOfPosition(entry, index);
	const blurb = BLURBS[entry.orgKey ?? ""];

	return (
		<div
			role="tabpanel"
			id={`${idPrefix}-panel-${index}`}
			aria-labelledby={`${idPrefix}-tab-${index}`}
			inert={!active}
			className={`col-start-1 row-start-1 min-w-0 p-5 pb-6 transition-opacity duration-150 motion-reduce:transition-none sm:p-6 ${
				active ? "opacity-100" : "pointer-events-none opacity-0"
			}`}
		>
			{showTitle && <p className="text-base text-gray-100 lowercase">{position.title}</p>}
			<p className="text-sm text-gray-400 lowercase">
				{month(position.start)} – {month(position.end)} · {lengthOf(position)} · {position.location}
				{isIrregularEmployment(position) && ` · ${position.type.toLowerCase()}`}
			</p>

			<Description value={position.description} />

			{projects.length > 0 && <DialogProjects projects={projects} featured={blurb?.dialogFeatured} />}
		</div>
	);
};

export const CompanyDialogBody: React.FC<{ entry: ExperienceEntry }> = ({ entry }) => {
	const positions = newestFirst(entry.positions);
	const [selected, setSelected] = useState(0);
	const scroller = useRef<HTMLDivElement>(null);
	const idPrefix = useId();
	const tabbed = positions.length > 1;

	const position = positions[selected];
	useEffect(() => {
		const coords = coordsOf(position);
		setPlace(coords && { lon: coords[0], lat: coords[1], label: position.location.toLowerCase() });
	}, [position]);

	// separate from the effect above: switching tabs must not clear the place in between, or the map would fly back first
	useEffect(() => () => setPlace(null), []);

	const select = (index: number) => {
		setSelected(index);
		scroller.current?.querySelector('[data-slot="scroll-area-viewport"]')?.scrollTo({ top: 0 });
	};

	return (
		<>
			<ScrollArea
				ref={scroller}
				className="shrink-0"
				style={{ maxHeight: "min(80dvh, calc(100dvh - 2rem))" }}
				viewportClassName="max-h-[inherit] overscroll-none [&>div]:!block"
				maskClassName="before:hidden after:from-black"
			>
				<header className={`sticky top-0 z-10 border-b border-purple-400/15 bg-black px-5 pt-5 pr-12 sm:px-6 sm:pt-6 ${tabbed ? "" : "pb-5"}`}>
					<div className="flex items-center gap-3">
						<CompanyLogo entry={entry} size={36} />
						<div>
							<MorphingDialogTitle className="text-lg font-semibold text-gray-100 lowercase">
								{entry.company}
							</MorphingDialogTitle>
							<p className="text-sm text-gray-400 lowercase">
								{spanOf(entry)}
								{entry.href && (
									<>
										{" · "}
										<a href={entry.href} target="_blank" rel="noreferrer" className={link}>
											website
											<ArrowUpRight aria-hidden className="ml-0.5 inline-block size-3.5 align-middle" />
										</a>
									</>
								)}
							</p>
						</div>
					</div>

					{tabbed && <Tabs positions={positions} selected={selected} onSelect={select} idPrefix={idPrefix} />}
				</header>

				<div className="grid grid-cols-1">
					{positions.map((position, index) => (
						<Panel
							key={`${position.title}-${position.start}`}
							entry={entry}
							position={position}
							index={index}
							active={index === selected}
							showTitle={!tabbed}
							idPrefix={idPrefix}
						/>
					))}
				</div>
			</ScrollArea>

			<MorphingDialogClose />
		</>
	);
};
