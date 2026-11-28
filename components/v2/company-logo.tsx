import Image from "next/image";
import type { ExperienceEntry } from "~/components/work/data";

/** A company's logo as a small glyph, tinted like the profile photo so brand colors don't fight the purple page. */
export const CompanyLogo: React.FC<{ entry: Pick<ExperienceEntry, "image" | "company">; size?: number }> = ({
	entry,
	size = 20,
}) => (
	<Image
		src={entry.image}
		alt=""
		aria-hidden
		width={size * 2}
		height={size * 2}
		className="shrink-0 rounded object-cover"
		style={{
			width: size,
			height: size,
			filter: "sepia(100%) saturate(175%) brightness(95%) hue-rotate(222deg)",
		}}
	/>
);
