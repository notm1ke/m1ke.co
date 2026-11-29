import { isUsTail } from "~/components/flight-map/explore/jetphotos";

/** Skywatch's gateway, which looks the photos up on JetPhotos. It doesn't allow this site's origin, so the browser asks us and we ask it. */
const GATEWAY = "https://gateway.skies.now/rpc/planes/jetphotos";

type GatewayPhoto = {
	Thumbnail: string;
	Link: string;
	Photographer: string;
	Aircraft: string;
	Airline: string;
	Location: string;
	DateTaken: string;
};

const DAY = 60 * 60 * 24;
// The gateway answers "no photos" when JetPhotos fails on its side too, so a miss is only remembered for a little while.
const MISS = 60 * 10;

const json = (photo: unknown, status: number, maxAge: number) =>
	Response.json(
		{ photo },
		{ status, headers: { "cache-control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 7}` } },
	);

/** The newest photo of a US registration, or `null`. Only the fields the hover card shows are passed on. */
export async function GET(request: Request) {
	const tail = new URL(request.url).searchParams.get("tail")?.toUpperCase() ?? "";
	if (!isUsTail(tail)) return json(null, 400, 60);

	const response = await fetch(GATEWAY, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ json: { registration: tail } }),
		signal: AbortSignal.timeout(8000),
	}).catch(() => null);

	if (!response?.ok) return json(null, 200, MISS);

	const body = (await response.json().catch(() => null)) as { json?: { Images?: GatewayPhoto[] } } | null;
	const first = body?.json?.Images?.[0];
	if (!first) return json(null, 200, MISS);

	return json(
		{
			thumbnail: first.Thumbnail,
			link: first.Link,
			photographer: first.Photographer,
			aircraft: first.Aircraft,
			airline: first.Airline,
			location: first.Location,
			taken: first.DateTaken,
		},
		200,
		DAY,
	);
}
