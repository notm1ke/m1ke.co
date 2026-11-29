import { Profile } from "~/components/profile";
import { FlightMap } from "~/components/flight-map";
import { ReactScan } from "~/components/react-scan";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
	const params = await searchParams;
	const gpu = params.gpu !== "0";

	return (
		<main className="fixed inset-0 z-20 overflow-hidden bg-black text-white">
			<ReactScan />
			<FlightMap gpu={gpu} />
			<div className="pointer-events-none relative z-10 p-6 sm:p-10">
				<Profile />
			</div>
		</main>
	);
}
