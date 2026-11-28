export type CompanyBlurb = {
	/** one sentence, shown under the role */
	summary: string;
	/** project titles (as in the project data) to show, in order; internal ones show as plain text. Without it, the first few public ones are linked. */
	featured?: string[];
	/** the same for the dialog, which has room for more and shows them as rows with their brief; the rest of the projects become pills */
	dialogFeatured?: string[];
	/** a "see the rest" link, for when `featured` is a small slice of a lot */
	more?: { label: string; href: string };
};

export const BLURBS: Record<string, CompanyBlurb> = {
	wmt: {
		summary: "ai experiments on web and mobile, the gcp data pipelines and stack behind walmart.com's social content.",
		featured: ["Walmart.com"],
		dialogFeatured: ["Walmart.com"]
	},
	uconn: {
		summary: "realtime classroom observability across 5 campuses, network security tooling, and enterprise device management automation.",
		featured: ["Srvmon", "Git Fragments Scanner", "Patch Compliance Tools"],
		dialogFeatured: ["Srvmon", "PCM Tools", "EMS Signage"],
	},
	ilefa: {
		summary: "founded a uconn engineering org making websites, open-source libraries and other projects relating to the university.",
		featured: ["Cobalt", "@ilefa/husky"],
		dialogFeatured: ["Cobalt", "@ilefa/husky"],
		more: { label: "more on github", href: "https://github.com/ilefa" },
	},
};

/** How many projects to link when a company doesn't say which. */
export const DEFAULT_FEATURED = 3;
