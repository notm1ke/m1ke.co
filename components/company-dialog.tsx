import { ArrowUpRight } from "lucide-react";
import { CompanyLogo } from "./company-logo";
import { DialogProjects } from "./dialog-projects/dialog-projects";
import { MorphingDialogClose, MorphingDialogTitle } from "./ui/morphing-dialog";
import { ScrollArea } from "./ui/scroll-area";
import { BLURBS } from "./work-content";
import { lengthOf, month, newestFirst, projectsOfPosition, spanOf } from "./work-helpers";
import { isIrregularEmployment, type ExperienceEntry, type ExperiencePosition } from "~/components/work/data";

const link =
	"underline decoration-purple-300/40 decoration-dotted underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200 focus-visible:text-purple-200 focus-visible:outline-none";

const DOT_SIZE = 6;
const DOT_CENTER = 10;

const Description: React.FC<{ value: ExperiencePosition["description"] }> = ({ value }) => {
	if (!value) return null;

	if (Array.isArray(value)) {
		return (
			<ul className="mt-2 list-disc space-y-1 pl-4 text-gray-400 marker:text-purple-400/50">
				{value.map((line, i) => (
					<li key={i}>{line}</li>
				))}
			</ul>
		);
	}

	if (typeof value === "string") return <p className="mt-2 text-gray-400">{value.replaceAll("\t", "")}</p>;
	return <div className="mt-2 text-gray-400">{value}</div>;
};

export const CompanyDialogBody: React.FC<{ entry: ExperienceEntry }> = ({ entry }) => {
	const positions = newestFirst(entry.positions);
	const blurb = BLURBS[entry.orgKey ?? ""];

	return (
		<>
			<ScrollArea
				className="shrink-0"
				style={{ maxHeight: "min(75dvh, calc(100dvh - 2rem))" }}
				viewportClassName="max-h-[inherit] overscroll-none"
				maskClassName="before:hidden after:from-black"
			>
			<header className="sticky top-0 z-10 border-b border-purple-400/15 bg-black p-5 pr-12">
				<div className="flex items-center gap-3">
					<CompanyLogo entry={entry} size={32} />
					<div>
						<MorphingDialogTitle className="font-semibold text-gray-100 lowercase">
							{entry.company}
						</MorphingDialogTitle>
						<p className="text-xs text-gray-500 lowercase">
							{spanOf(entry)}
							{entry.href && (
								<>
									{" · "}
									<a href={entry.href} target="_blank" rel="noreferrer" className={link}>
										website
										<ArrowUpRight aria-hidden className="ml-0.5 inline-block size-3 align-middle" />
									</a>
								</>
							)}
						</p>
					</div>
				</div>
			</header>

				<div className="p-5 text-sm">
				<ol className="relative space-y-6 pl-5">
					<span
						aria-hidden
						className="absolute left-0 w-px bg-purple-400/25"
						style={{ top: DOT_CENTER, bottom: 0 }}
					/>
					{positions.map((position, index) => {
						const projects = projectsOfPosition(entry, index);

						return (
							<li key={`${position.title}-${position.start}`} className="relative">
								<span
									aria-hidden
									className="absolute rounded-full bg-purple-300/80"
									style={{ top: DOT_CENTER - DOT_SIZE / 2, left: `calc(-1.25rem + 0.5px - ${DOT_SIZE / 2}px)`, width: DOT_SIZE, height: DOT_SIZE }}
								/>

								<p className="text-gray-100 lowercase">
									{position.title}
									{isIrregularEmployment(position) && (
										<span className="ml-2 text-xs text-gray-400">({position.type.toLowerCase()})</span>
									)}
								</p>
								<p className="text-xs text-gray-500 lowercase">
									{month(position.start)} – {month(position.end)} · {lengthOf(position)} · {position.location}
								</p>

								<Description value={position.description} />

								{projects.length > 0 && <DialogProjects projects={projects} featured={blurb?.dialogFeatured} />}
							</li>
						);
					})}
				</ol>
				</div>
			</ScrollArea>

			<MorphingDialogClose />
		</>
	);
};
