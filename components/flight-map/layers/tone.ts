export const NOISE_SIZE = 256;
const NOISE_LATTICE = 16;

/** Smooth noise that tiles, so it can scroll forever by wrapping the lookup. Two octaves, 0 to 1. */
export const buildNoise = (): Float32Array => {
	let seed = 1234;
	const random = () => {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 0xffffffff;
	};

	const octave = (cells: number) => {
		const lattice = Float32Array.from({ length: cells * cells }, random);
		const at = (x: number, y: number) => lattice[(y % cells) * cells + (x % cells)];
		const ease = (t: number) => t * t * (3 - 2 * t);

		return (px: number, py: number) => {
			const fx = (px / NOISE_SIZE) * cells;
			const fy = (py / NOISE_SIZE) * cells;
			const x0 = Math.floor(fx);
			const y0 = Math.floor(fy);
			const tx = ease(fx - x0);
			const ty = ease(fy - y0);
			const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
			const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
			return top * (1 - ty) + bottom * ty;
		};
	};

	const low = octave(NOISE_LATTICE);
	const high = octave(NOISE_LATTICE * 2);
	const out = new Float32Array(NOISE_SIZE * NOISE_SIZE);

	for (let y = 0; y < NOISE_SIZE; y++) {
		for (let x = 0; x < NOISE_SIZE; x++) {
			out[y * NOISE_SIZE + x] = low(x, y) * 0.65 + high(x, y) * 0.35;
		}
	}

	return out;
};
