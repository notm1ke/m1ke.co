export type TailPhoto = {
	thumbnail: string;
	link: string;
	photographer: string;
	aircraft: string;
	airline: string;
	location: string;
	taken: string;
};

/** Photos are only looked up for US registrations: N, then a digit. */
export const isUsTail = (tail: string) => /^N\d[0-9A-Z]{0,4}$/.test(tail);

const photos = new Map<string, Promise<TailPhoto | null>>();

/** A tail's photo, asked for once: a card that opens again, or a second flight on the same plane, reuses the answer. A miss isn't kept, so hovering again tries again. */
export const loadPhoto = (tail: string) => {
	let photo = photos.get(tail);
	if (!photo) {
		photo = fetch(`/api/jetphotos?tail=${encodeURIComponent(tail)}`)
			.then((response) => (response.ok ? response.json() : null))
			.then((body: { photo: TailPhoto | null } | null) => body?.photo ?? null)
			.catch(() => null)
			.then((result) => {
				if (!result) photos.delete(tail);
				return result;
			});
		photos.set(tail, photo);
	}
	return photo;
};
