"use client";

import { ArrowUpRight } from "lucide-react";
import { Fragment, useRef, useState } from "react";
import { CompanyDialogBody } from "./company-dialog";
import { CompanyLogo } from "./company-logo";
import { DitherBackdrop } from "./dialog-backdrop/dither-backdrop";
import {
	HoverCard,
	HoverCardArrow,
	HoverCardContent,
	HoverCardPortal,
	HoverCardTrigger,
} from "./ui/animated-hover-card";
import { MorphingDialog, MorphingDialogContent, MorphingDialogTrigger } from "./ui/morphing-dialog";
import { BLURBS } from "./work-content";
import { featuredProjectsOf, linkable, PAST, rolesOf, spanOf } from "./work-helpers";
import type { ExperienceEntry } from "~/components/work/data";

// `lowercase` is explicit: the css reset gives buttons `text-transform: none`, so they don't inherit the page's
const link =
	"cursor-pointer lowercase underline decoration-purple-300/40 decoration-dotted underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200 focus-visible:text-purple-200 focus-visible:outline-none";

const projectLink =
	"underline decoration-purple-300/40 decoration-dotted underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200 focus-visible:text-purple-200 focus-visible:outline-none";

/** What a company's hover card says: who, what role and when, what it was in a sentence, and where to look. */
const CompanyCard: React.FC<{ entry: ExperienceEntry }> = ({ entry }) => {
	const blurb = BLURBS[entry.orgKey ?? ""];
	const { shown, internal } = featuredProjectsOf(entry);

	return (
		<div className="space-y-3 text-sm lowercase">
			<div>
				<div className="flex items-center gap-2">
					<CompanyLogo entry={entry} size={20} />
					<p className="font-semibold text-gray-100">
						{entry.href ? (
							<a href={entry.href} target="_blank" rel="noreferrer" className={projectLink}>
								{entry.company}
							</a>
						) : (
							entry.company
						)}
					</p>
				</div>
				<p className="mt-2 text-gray-300">{rolesOf(entry)}</p>
				<p className="text-xs text-gray-500">{spanOf(entry)}</p>
			</div>

			{blurb && <p className="text-gray-400">{blurb.summary}</p>}

			{(shown.length > 0 || internal > 0 || blurb?.more) && (
				<ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-200">
					{shown.map((project) => (
						<li key={project.title}>
							{linkable(project) ? (
								<>
									<a href={project.href} target="_blank" rel="noreferrer" className={projectLink}>
										{project.title}
									</a>
									<ArrowUpRight aria-hidden className="ml-1 inline-block size-3 align-middle text-gray-500" />
								</>
							) : (
								project.title
							)}
						</li>
					))}
					{blurb?.more && (
						<li>
							<a href={blurb.more.href} target="_blank" rel="noreferrer" className={projectLink}>
								{blurb.more.label}
							</a>
							<ArrowUpRight aria-hidden className="ml-1 inline-block size-3 align-middle text-gray-500" />
						</li>
					)}
					{internal > 0 && <li className="text-gray-500">+ {internal} internal tools</li>}
				</ul>
			)}

			<p className="text-xs text-gray-600">click for more details</p>
		</div>
	);
};

/** One company in the list: hover for the quick card, click for the dialog, which grows out of the name. The card steps aside while it's open. */
const PastCompany: React.FC<{ entry: ExperienceEntry; tweak?: boolean }> = ({ entry, tweak }) => {
	const [hoverOpen, setHoverOpen] = useState(false);
	const [dialogOpen, setDialogOpen] = useState(false);
	// A press on the name means the dialog is about to open. Radix treats the press as a click outside the card and starts
	// dismissing it ~100ms before the click that opens the dialog, so the card has to know from the press.
	const [pressing, setPressing] = useState(false);
	const trigger = useRef<HTMLButtonElement>(null);

	return (
		<MorphingDialog
			// With the tweak pane up the dialog isn't modal, or it would trap focus and keep the pane from being used
			modal={!tweak}
			open={dialogOpen}
			onOpenChange={(next) => {
				setDialogOpen(next);
				if (next) setHoverOpen(false);
				else setPressing(false);
			}}
		>
			<HoverCard
				open={hoverOpen && !dialogOpen}
				onOpenChange={(next) => {
					// Closing the dialog returns focus to the name, which Radix takes as a reason to open the card: only open it for a
					// name that's hovered or keyboard-focused (a focus after a mouse click isn't `:focus-visible`).
					const el = trigger.current;
					if (next && !(el?.matches(":hover") || el?.matches(":focus-visible"))) return;
					setHoverOpen(next);
				}}
				openDelay={80}
				closeDelay={200}
			>
				<HoverCardTrigger asChild>
					<MorphingDialogTrigger
						ref={trigger}
						className={link}
						onPointerDown={() => setPressing(true)}
						onPointerLeave={() => setPressing(false)}
					>{entry.company}</MorphingDialogTrigger>
				</HoverCardTrigger>

				{/* in the body, so it's above the page and doesn't inherit its lowercase text and glow */}
				<HoverCardPortal>
					<HoverCardContent
						side="bottom"
						align="start"
						sideOffset={10}
						collisionPadding={16}
						// The dialog grows out of the name, which drags the card's anchor with it, so the card would slide
						// along as it fades. Instead it leaves at once, from the press that opens the dialog.
						instantExit={dialogOpen || pressing}
						className="z-50 w-80 rounded-lg border border-purple-400/25 bg-black/90 p-4 font-mono text-gray-200 shadow-xl shadow-black/60 backdrop-blur-md"
					>
						<CompanyCard entry={entry} />
						<HoverCardArrow className="fill-black/90" width={14} height={7} />
					</HoverCardContent>
				</HoverCardPortal>
			</HoverCard>

			<MorphingDialogContent
				backdrop={<DitherBackdrop />}
				className="relative flex max-h-full w-full max-w-xl flex-col overflow-hidden border border-purple-400/25 bg-black/95 font-mono text-gray-200 shadow-2xl shadow-black/70"
			>
				<CompanyDialogBody entry={entry} />
			</MorphingDialogContent>
		</MorphingDialog>
	);
};

/** Where I've worked, as a comma-separated list: hover for a quick card, click for the full story. A tap opens the dialog on touch. */
export const PastCompanies: React.FC<{ tweak?: boolean }> = ({ tweak }) => (
	<p>
		{PAST.map((entry, i) => (
			<Fragment key={entry.company}>
				<PastCompany entry={entry} tweak={tweak} />
				{i < PAST.length - 1 && ", "}
			</Fragment>
		))}
	</p>
);
