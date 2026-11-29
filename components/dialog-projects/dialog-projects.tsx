"use client";

import { Globe, Lock } from "lucide-react";
import { useRef, useState } from "react";
import { getLangIcon } from "~/components/project/lang-icon";
import { SiteFavicon } from "~/components/site-favicon";
import { GithubMarkIcon } from "~/components/ui/icons/github-mark";
import { NpmIcon } from "~/components/ui/icons/npm";
import type { Project } from "~/components/project/data";
import {
	HoverCard,
	HoverCardArrow,
	HoverCardContent,
	HoverCardPortal,
	HoverCardTrigger,
} from "../ui/animated-hover-card";
import { realBrief } from "../work-helpers";

const isOpen = (project: Project): project is Project & { href: string } =>
	project.visibility === "public" && Boolean(project.href);

// internal sites don't have a favicon to fetch, so only public ones get one
const ProjectIcon: React.FC<{ project: Project }> = ({ project }) => {
	if (project.type === "web" && isOpen(project)) {
		return <SiteFavicon url={project.href} className="size-4 shrink-0" />;
	}

	const Icon = getLangIcon(project.lang);
	return <Icon className="size-4 shrink-0 text-gray-400" />;
};

const Tag: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<span className="rounded border border-purple-400/20 px-1 text-[10px] leading-4 text-gray-500 lowercase">
		{children}
	</span>
);

type Source = { kind: "github" | "npm" | "web"; label: string };

/** Where a link goes: the repo for github, the package for npm, otherwise the hostname (subdomain included). */
const sourceOf = (href: string): Source => {
	try {
		const url = new URL(href);
		const host = url.hostname.replace(/^www\./, "");
		const parts = url.pathname.split("/").filter(Boolean);

		if (host === "github.com" && parts.length > 0) return { kind: "github", label: parts.slice(0, 2).join("/") };

		if (host === "npmjs.com" && parts[0] === "package" && parts.length > 1) {
			const name = parts[1].startsWith("@") ? parts.slice(1, 3).join("/") : parts[1];
			return { kind: "npm", label: name };
		}

		return { kind: "web", label: host };
	} catch {
		return { kind: "web", label: href };
	}
};

const SourceLink: React.FC<{ href: string }> = ({ href }) => {
	const { kind, label } = sourceOf(href);

	// the icons are nudged down a pixel: lowercase text sits below the middle of its line, so a centered icon looks high
	return (
		<span className="inline-flex items-center gap-1.5 leading-4">
			{kind === "github" && <GithubMarkIcon size={14} className="shrink-0 translate-y-px" />}
			{kind === "npm" && <NpmIcon size={13} className="shrink-0 translate-y-px rounded-[2px]" />}
			{kind === "web" && <Globe aria-hidden className="size-3.5 shrink-0 translate-y-px" />}
			<span className="break-all">{label}</span>
		</span>
	);
};

/**
 * What to say about a project: the brief as the headline and the rest of the description under it. Most descriptions are
 * the brief plus a few more sentences, so the brief is cut from the front; a project without a real brief leads with its description.
 */
const describe = (project: Project) => {
	const brief = realBrief(project);
	const { description } = project;

	if (brief == null) return { headline: description, rest: null };
	if (typeof brief === "string" && typeof description === "string") {
		const rest = description.startsWith(brief) ? description.slice(brief.length).trim() : description;
		return { headline: brief, rest: rest || null };
	}
	return { headline: brief, rest: description };
};

const pill =
	"inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-sm transition-colors focus-visible:outline-none focus-visible:border-purple-400/50 focus-visible:text-purple-200";

const PROJECT_PILL = {
	open: `${pill} cursor-pointer border-purple-400/20 text-gray-300 hover:border-purple-400/50 hover:bg-purple-400/5 hover:text-purple-200`,
	internal: `${pill} cursor-default border-dashed border-purple-400/20 text-gray-500 hover:border-purple-400/40 hover:text-gray-300`,
};

const ProjectCardBody: React.FC<{ project: Project }> = ({ project }) => {
	const { headline, rest } = describe(project);

	return (
		<div className="space-y-2">
			<div className="flex items-center gap-2 text-sm font-semibold text-gray-100">
				<ProjectIcon project={project} />
				{project.title}
			</div>

			<div className="break-words text-gray-200">{headline}</div>
			{rest && <div className="line-clamp-4 break-words text-gray-500">{rest}</div>}

			<div className="flex items-center gap-2 border-t border-purple-400/10 pt-2 text-gray-500">
				{isOpen(project) ? (
					<span className="text-purple-300/80">
						<SourceLink href={project.href} />
					</span>
				) : (
					<span className="inline-flex items-center gap-1.5 lowercase">
						<Lock aria-hidden className="size-3 shrink-0" />
						{project.visibility === "internal" ? "internal tool" : `${project.visibility} project`}
					</span>
				)}
				{project.archived && <span className="lowercase">· archived</span>}
			</div>
		</div>
	);
};

const Pill: React.FC<{ project: Project }> = ({ project }) => {
	const [open, setOpen] = useState(false);
	const trigger = useRef<HTMLElement>(null);

	// Radix opens the card on any focus; only a hover or keyboard focus should (not the dialog handing focus back, or a click)
	const onOpenChange = (next: boolean) => {
		const el = trigger.current;
		if (next && !(el?.matches(":hover") || el?.matches(":focus-visible"))) return;
		setOpen(next);
	};

	const content = (
		<>
			<ProjectIcon project={project} />
			{project.title}
		</>
	);

	return (
		<HoverCard open={open} onOpenChange={onOpenChange} openDelay={120} closeDelay={80}>
			<HoverCardTrigger asChild>
				{isOpen(project) ? (
					<a
						ref={trigger as React.RefObject<HTMLAnchorElement>}
						href={project.href}
						target="_blank"
						rel="noreferrer"
						className={PROJECT_PILL.open}
					>
						{content}
					</a>
				) : (
					<span
						ref={trigger as React.RefObject<HTMLSpanElement>}
						tabIndex={0}
						className={PROJECT_PILL.internal}
					>
						{content}
					</span>
				)}
			</HoverCardTrigger>

			{/* in the body, above the dialog (z-50): the dialog's scroll area would clip it */}
			<HoverCardPortal>
				<HoverCardContent
					side="right"
					align="start"
					sideOffset={10}
					collisionPadding={16}
					className="z-[60] w-72 rounded-lg border border-purple-400/25 bg-black/90 p-3 font-mono text-xs text-gray-200 shadow-xl shadow-black/60 backdrop-blur-md"
				>
					<ProjectCardBody project={project} />
					<HoverCardArrow className="fill-black/90" width={14} height={7} />
				</HoverCardContent>
			</HoverCardPortal>
		</HoverCard>
	);
};

const Featured: React.FC<{ project: Project }> = ({ project }) => {
	const { headline, rest } = describe(project);

	return (
		<li className="flex gap-2.5">
			<span className="mt-0.5 flex size-4 shrink-0 items-center justify-center overflow-hidden">
				<ProjectIcon project={project} />
			</span>
			<div className="min-w-0 space-y-1">
				<div className="flex flex-wrap items-baseline gap-x-2">
					<span className="text-base text-gray-100">{project.title}</span>
					{project.archived && <Tag>archived</Tag>}
					{project.visibility === "internal" && <Tag>internal</Tag>}
				</div>
				<div className="text-sm text-gray-300">{headline}</div>
				{rest && <div className="line-clamp-5 text-sm text-gray-400">{rest}</div>}
				{isOpen(project) && (
					<a
						href={project.href}
						target="_blank"
						rel="noreferrer"
						className="inline-flex text-sm text-purple-300/70 transition-colors hover:text-purple-200 focus-visible:text-purple-200 focus-visible:outline-none"
					>
						<SourceLink href={project.href} />
					</a>
				)}
			</div>
		</li>
	);
};

/** A role's projects: the featured ones as rows with their brief, then the rest as pills with a card on hover. */
export const DialogProjects: React.FC<{ projects: Project[]; featured?: string[] }> = ({ projects, featured }) => {
	const top = (featured ?? []).flatMap((title) => projects.filter((project) => project.title === title));
	const rest = projects.filter((project) => !top.includes(project));

	return (
		<div className="mt-4">
			<p className="mb-3 text-sm text-gray-400 lowercase">projects</p>

			{top.length > 0 && (
				<ul className="space-y-2.5">
					{top.map((project) => (
						<Featured key={project.title} project={project} />
					))}
				</ul>
			)}

			{top.length > 0 && rest.length > 0 && <div className="my-3 border-t border-purple-400/10" />}

			{rest.length > 0 && (
				<div className="flex flex-wrap gap-1.5">
					{rest.map((project) => (
						<Pill key={project.title} project={project} />
					))}
				</div>
			)}
		</div>
	);
};
