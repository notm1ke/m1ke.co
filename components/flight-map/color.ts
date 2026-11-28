export const hexToRgb = (hex: string): [number, number, number] => {
	const value = parseInt(hex.replace("#", "").slice(0, 6), 16);
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};
