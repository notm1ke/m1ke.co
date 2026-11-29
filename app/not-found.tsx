import Link from "next/link";
import type { Metadata } from "next";
import { FlightMap } from "~/components/flight-map";

export const metadata: Metadata = {
	title: "Not found",
	robots: { index: false },
};

const link =
	"underline decoration-purple-300/40 underline-offset-4 transition-colors hover:text-purple-200 hover:decoration-purple-200";

export default function NotFound() {
	return (
		<main className="fixed inset-0 z-20 overflow-hidden bg-black text-white">
			<FlightMap />
			<div className="pointer-events-none relative z-10 p-6 sm:p-10">
				<div
					data-map-scrim
					className="pointer-events-none flex max-w-md flex-col gap-4 text-sm leading-relaxed text-gray-200 lowercase [text-shadow:0_0_14px_rgb(0_0_0/0.9)] [&_a]:pointer-events-auto"
				>
					<div>
						<h1 className="font-pixel-square text-5xl text-purple-300">404</h1>
						<p className="mt-1 text-gray-300">page not found</p>
					</div>

					<p>this route isn&apos;t on the map. it may have been moved, or it never existed.</p>

					<p>
						<Link prefetch href="/" className={link}>
							go back to home
						</Link>
					</p>
				</div>
			</div>
		</main>
	);
}
