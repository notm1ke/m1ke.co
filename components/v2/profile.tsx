import Image from "next/image";
import { SocialConfig } from "~/util";
import { ExploreSwap } from "./flight-map/explore/swap";
import { PastCompanies } from "./past-companies";

const link =
	"underline decoration-purple-300/40 underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200";

/** Who this is, top left. Placeholder copy. `data-map-scrim` is what the map darkens behind. */
export const Profile: React.FC<{ tweak?: boolean }> = ({ tweak }) => (
	<div
		data-map-scrim
		className="pointer-events-none flex max-w-md flex-col gap-8 text-sm leading-relaxed text-gray-200 lowercase [text-shadow:0_0_14px_rgb(0_0_0/0.9)] [&_a]:pointer-events-auto [&_button]:pointer-events-auto"
	>
		<header className="flex items-center gap-4">
			<Image
				src="/me.png"
				alt="Mike Medved"
				width={56}
				height={56}
				className="size-14 rounded-md border border-purple-400/40 object-cover"
				style={{ filter: "sepia(100%) saturate(175%) brightness(95%) hue-rotate(222deg)" }}
				priority
			/>
			<div>
				<h1 className="font-pixel-square text-2xl text-purple-300">mike medved</h1>
				<p className="text-gray-300">san francisco, ca</p>
			</div>
		</header>

		<ExploreSwap>
		<section>
			<h2 className="mb-1 font-semibold text-white">currently</h2>
			<p>
				engineering at{" "}
				<a href="https://twocents.com" className={link}>
					twocents
				</a>
				. working on{" "}
				<a href="https://skies.now" className={link}>
					skywatch
				</a>{" "}
				and other side projects in my free time.
			</p>
		</section>

		<section>
			<h2 className="mb-1 font-semibold text-white">past</h2>
			<PastCompanies tweak={tweak} />
		</section>

		<section>
			<h2 className="mb-1 font-semibold text-white">links</h2>
			<ul>
				<li>
					<a href={SocialConfig.github} className={link}>
						github
					</a>
				</li>
				<li>
					<a href={SocialConfig.linkedin} className={link}>
						linkedin
					</a>
				</li>
				<li>
					<a href={SocialConfig.email} className={link}>
						email
					</a>
				</li>
			</ul>
		</section>
		</ExploreSwap>
	</div>
);
