import { hexToRgb } from "../color";
import type { Layout } from "../geo";
import type { MapParams } from "../params";

export type Rect = { x: number; y: number; width: number; height: number };

/** A soft vignette from the screen's top left corner out past the far edge of each rect, so the text stands out without a visible box. Drawn once into its own canvas and redrawn only when the rects, size or settings change. */
export class Scrim {
	private canvas = document.createElement("canvas");
	private key = "";
	private rects: Rect[] = [];

	setRects(rects: Rect[]) {
		this.rects = rects;
		this.key = "";
	}

	getRects() {
		return this.rects;
	}

	draw(ctx: CanvasRenderingContext2D, layout: Layout, params: MapParams) {
		if (!this.rects.length || params.scrimStrength <= 0) return;

		const { width, height, dpr } = layout;
		const key = [width, height, dpr, params.background, params.scrimStrength, params.scrimBlur, params.scrimPad]
			.concat(this.rects.flatMap((r) => [r.x, r.y, r.width, r.height]))
			.join("|");

		if (key !== this.key) {
			this.key = key;
			this.render(layout, params);
		}

		ctx.drawImage(this.canvas, 0, 0);
	}

	private render({ width, height, dpr }: Layout, params: MapParams) {
		this.canvas.width = Math.round(width * dpr);
		this.canvas.height = Math.round(height * dpr);

		const ctx = this.canvas.getContext("2d")!;
		const [r, g, b] = hexToRgb(params.background);
		const pad = params.scrimPad * dpr;
		const blur = params.scrimBlur * dpr;

		// The shape starts well off-screen, so the blur has nothing to fade against on the left and top.
		const origin = -blur * 3 - 50;

		// It's drawn far off to the side and only its shadow lands on the canvas: that's the blurred shape.
		const offset = this.canvas.width + blur * 4 + 200;
		ctx.shadowColor = `rgba(${r},${g},${b},${params.scrimStrength})`;
		ctx.shadowBlur = blur;
		ctx.shadowOffsetX = offset;
		ctx.fillStyle = "#000";

		for (const rect of this.rects) {
			const right = (rect.x + rect.width) * dpr + pad;
			const bottom = (rect.y + rect.height) * dpr + pad;
			ctx.fillRect(origin - offset, origin, right - origin, bottom - origin);
		}
	}
}
