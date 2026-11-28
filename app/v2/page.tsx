import type { Metadata } from "next";
import { FlightMap } from "~/components/v2/flight-map";
import { Profile } from "~/components/v2/profile";
import { ReactScan } from "~/components/v2/react-scan";

export const metadata: Metadata = {
	title: "v2",
	robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The redesign, in progress. Dev flags: `?tweak` / `?tweak=0` (tweak pane, on in dev), `?scan` / `?scan=0` (React Scan, on in
 * dev; use `?scan=0` when measuring performance), `?explore=0` (no mouse interaction), `?gpu=0` (CPU dither). It's
 * `fixed inset-0` with its own background to cover the shared root layout's footer.
 */
export default async function V2({ searchParams }: { searchParams: SearchParams }) {
	const params = await searchParams;
	const scan = params.scan === "0" ? false : params.scan !== undefined || process.env.NODE_ENV === "development";
	const explore = params.explore !== "0";
	const gpu = params.gpu !== "0";
	const tweak = params.tweak === "0" ? false : params.tweak !== undefined || process.env.NODE_ENV === "development";

	return (
		<main className="fixed inset-0 z-20 overflow-hidden bg-black text-white">
			{scan && <ReactScan />}
			<FlightMap tweak={tweak} explore={explore} gpu={gpu} />
			<div className="pointer-events-none relative z-10 p-6 sm:p-10">
				<Profile tweak={tweak} />
			</div>
		</main>
	);
}
