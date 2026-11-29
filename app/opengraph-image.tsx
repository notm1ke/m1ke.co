import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { airportDots, arcPaths, landPath, OG_SIZE, planes } from "~/components/og-image/map";

export const alt = "Mike Medved";
export const size = OG_SIZE;
export const contentType = "image/png";

const PURPLE = "#b19eef";

const X_LOGO =
	"M714.163 519.284 1160.89 0h-105.86L667.137 450.887 357.328 0H0l468.492 681.821L0 1226.37h105.866l409.625-476.152 327.181 476.152H1200L714.137 519.284h.026ZM569.165 687.828l-47.468-67.894-377.686-540.24h162.604l304.797 435.991 47.468 67.894 396.2 566.721H892.476L569.165 687.854v-.026Z";

const font = (file: string) => readFile(join(process.cwd(), "app/fonts", file));

export default async function OpenGraphImage() {
	const { width, height } = OG_SIZE;
	const [pixel, mono] = await Promise.all([
		font("GeistPixel-Square.ttf"),
		font("GeistMono-Regular.ttf")
	]);
	
	return new ImageResponse(
		<div style={{ display: "flex", position: "relative", width, height, background: "#000" }}>
			<svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", left: 0, top: 0 }}>
				<path d={landPath()} fill={PURPLE} fillOpacity={0.55} />

				{arcPaths().map((d, i) => (
					<path key={i} d={d} fill="none" stroke={PURPLE} strokeOpacity={0.45} strokeWidth={1.5} />
				))}
			</svg>

			<div
				style={{
					position: "absolute",
					left: 0,
					top: 0,
					width,
					height,
					backgroundImage:
						"radial-gradient(ellipse at 0% 100%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.8) 30%, rgba(0,0,0,0) 70%)",
				}}
			/>

			{/* above the vignette, which is only for the land and arcs: the planes and airports stay at full strength */}
			<svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", left: 0, top: 0 }}>
				{planes().map(({ plane, flown }, i) => (
					<g key={i}>
						<path d={flown} fill="none" stroke="#d8ccff" strokeOpacity={0.75} strokeWidth={1.75} />
						<path d={plane} fill="#f3eeff" />
					</g>
				))}

				{airportDots().map(({ iata, x, y, r }) => (
					<circle key={iata} cx={x} cy={y} r={r} fill="#d8ccff" />
				))}
			</svg>

			<div style={{ position: "absolute", left: 72, bottom: 64, display: "flex", flexDirection: "column" }}>
				{/* the pixel font's first glyph starts about 7px inside its box; pulled left so it lines up with the logo below */}
				<div style={{ display: "flex", fontFamily: "GeistPixel", fontSize: 92, lineHeight: 1, color: "#d8b4fe", marginLeft: -6 }}>
					mike medved
				</div>
				<div style={{ display: "flex", alignItems: "center", fontFamily: "GeistMono", fontSize: 34, color: "#9ca3af", marginTop: 22 }}>
					<svg width={25} height={25.6} viewBox="0 0 1200 1227" style={{ marginRight: 16 }}>
						<path d={X_LOGO} fill="#9ca3af" />
					</svg>
					/ github @notm1ke
				</div>
			</div>
		</div>,
		{
			...OG_SIZE,
			fonts: [
				{ name: "GeistPixel", data: pixel, style: "normal", weight: 400 },
				{ name: "GeistMono", data: mono, style: "normal", weight: 400 },
			],
		},
	);
}
