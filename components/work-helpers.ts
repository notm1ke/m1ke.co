import moment from "moment";
import { Projects, type Project } from "~/components/project/data";
import {
	isIrregularEmployment,
	WorkExperience,
	type ExperienceEntry,
	type ExperiencePosition,
} from "~/components/work/data";
import { BLURBS, DEFAULT_FEATURED } from "./work-content";

export const PAST = WorkExperience.filter((entry) => !entry.positions.some((position) => position.current));

export const newestFirst = (positions: ExperiencePosition[]) =>
	[...positions].sort((a, b) => moment(b.start).diff(moment(a.start)));

export const month = (date?: string) => moment(date).format("MMM YYYY");

/** "software engineer ii, software engineer intern": every role on one line, newest first. */
export const rolesOf = (entry: ExperienceEntry) =>
	newestFirst(entry.positions)
		.map((position) => position.title + (isIrregularEmployment(position) ? " (contract)" : ""))
		.join(", ");

/** From the first start to the last end: "may 2023 – mar 2026". */
export const spanOf = (entry: ExperienceEntry) => {
	const positions = newestFirst(entry.positions);
	return `${month(positions[positions.length - 1].start)} – ${month(positions[0].end)}`;
};

/** "2024 – 2026", or just "2023" for a role inside one year. */
export const yearsOf = ({ start, end }: ExperiencePosition) => {
	const from = moment(start).year();
	const to = end ? moment(end).year() : null;
	if (to === null) return `${from} – present`;
	return from === to ? `${from}` : `${from} – ${to}`;
};

/** "1y 8mo", "5mo": a rough length of one role. */
export const lengthOf = ({ start, end }: ExperiencePosition) => {
	const months = Math.max(1, moment(end).diff(moment(start), "months"));
	const years = Math.floor(months / 12);
	const rest = months % 12;
	return [years && `${years}y`, rest && `${rest}mo`].filter(Boolean).join(" ");
};

export type LinkableProject = Project & { href: string };

export const linkable = (project: Project): project is LinkableProject =>
	project.visibility === "public" && Boolean(project.href);

/** The projects a hover card names: the ones its blurb features (internal ones too, as plain text), or else the first few public links. */
export const featuredProjectsOf = (entry: ExperienceEntry) => {
	const mine = Projects.filter((project) => project.org === entry.orgKey);
	const featured = BLURBS[entry.orgKey ?? ""]?.featured;

	const shown: Project[] = featured
		? featured.flatMap((title) => mine.filter((project) => project.title === title))
		: mine.filter(linkable).slice(0, DEFAULT_FEATURED);

	return {
		shown,
		internal: mine.filter((project) => project.visibility === "internal" && !shown.includes(project)).length,
	};
};

/** Every project of a company that belongs to one of its roles (a project's `position` indexes the roles, newest first). */
export const projectsOfPosition = (entry: ExperienceEntry, index: number) =>
	Projects.filter((project) => project.org === entry.orgKey && project.position === index);

/** The data has a few placeholder briefs; they shouldn't be shown. */
export const realBrief = (project: Project) =>
	typeof project.brief === "string" && ["temp", "tbd", "todo", ""].includes(project.brief.trim().toLowerCase())
		? null
		: project.brief;
