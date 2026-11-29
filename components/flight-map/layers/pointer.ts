/** The cursor over the map, in css pixels. `amount` eases toward 1 while it's over the page and back to 0 when it leaves. */
export type Pointer = {
	x: number;
	y: number;
	amount: number;
	target: number;
};

export const createPointer = (): Pointer => ({ x: -9999, y: -9999, amount: 0, target: 0 });
