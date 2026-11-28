import { FlightMap } from "~/components/flight-map";
import { Profile } from "~/components/profile";
import { ReactScan } from "~/components/react-scan";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Dev flags: `?scan` / `?scan=0` (React Scan, on in dev; use `?scan=0` when measuring performance), `?explore=0` (no mouse
 * interaction), `?gpu=0` (CPU dither).
 */
export default async function Home({ searchParams }: { searchParams: SearchParams }) {
	const params = await searchParams;
	const scan = params.scan === "0" ? false : params.scan !== undefined || process.env.NODE_ENV === "development";
	const explore = params.explore !== "0";
	const gpu = params.gpu !== "0";

	return (
		<main className="fixed inset-0 z-20 overflow-hidden bg-black text-white">
			{scan && <ReactScan />}
			<FlightMap explore={explore} gpu={gpu} />
			<div className="pointer-events-none relative z-10 p-6 sm:p-10">
				<Profile />
			</div>
		</main>
	);
}
