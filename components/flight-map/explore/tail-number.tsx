"use client";

import { Camera, CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	HoverCard,
	HoverCardArrow,
	HoverCardContent,
	HoverCardPortal,
	HoverCardTrigger,
} from "~/components/ui/animated-hover-card";
import { isUsTail, loadPhoto, type TailPhoto } from "./jetphotos";

const Card: React.FC<{ tail: string }> = ({ tail }) => {
	// undefined while it loads, null when there's no photo
	const [photo, setPhoto] = useState<TailPhoto | null | undefined>(undefined);
	const [loaded, setLoaded] = useState(false);

	useEffect(() => {
		let cancelled = false;
		void loadPhoto(tail).then((result) => {
			if (!cancelled) setPhoto(result);
		});
		return () => {
			cancelled = true;
		};
	}, [tail]);

	return (
		<div className="space-y-2">
			<div className="relative aspect-[3/2] overflow-hidden rounded bg-purple-400/5">
				{photo === undefined && <div className="absolute inset-0 animate-pulse bg-purple-400/10" />}

				{photo === null && (
					<div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-gray-500">
						<CameraOff aria-hidden className="size-5" />
						no photos of {tail.toLowerCase()} yet
					</div>
				)}

				{photo && (
					// a plain img: next/image would fetch it from the server, and the photo host turns that away
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={photo.thumbnail}
						alt={`${photo.aircraft} ${tail}`}
						onLoad={() => setLoaded(true)}
						className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
					/>
				)}
			</div>

			{photo && (
				<div className="space-y-0.5">
					<div className="text-gray-200">
						{photo.airline} {photo.aircraft}
					</div>
					<div className="flex items-center gap-1.5 text-gray-500">
						<Camera aria-hidden className="size-3 shrink-0" />
						<span className="min-w-0 truncate">{photo.photographer}</span>
						<span aria-hidden>·</span>
						<a
							href={photo.link}
							target="_blank"
							rel="noreferrer"
							className="shrink-0 text-purple-300/80 transition-colors hover:text-purple-200 focus-visible:text-purple-200 focus-visible:outline-none"
						>
							jetphotos
						</a>
					</div>
				</div>
			)}
		</div>
	);
};

/** A tail number. A US one (the only kind JetPhotos is searched for) gets a card with a photo of the plane on hover or focus; anything else is plain text. */
export const TailNumber: React.FC<{ tail: string; className?: string }> = ({ tail, className }) => {
	const [open, setOpen] = useState(false);
	const trigger = useRef<HTMLSpanElement>(null);

	if (!isUsTail(tail)) return <span className={className}>{tail}</span>;

	// Radix opens the card on any focus; only a hover or keyboard focus should (not a click, or focus handed back)
	const onOpenChange = (next: boolean) => {
		const el = trigger.current;
		if (next && !(el?.matches(":hover") || el?.matches(":focus-visible"))) return;
		setOpen(next);
	};

	// the lookup starts at the pointer, ahead of the card's open delay
	const prefetch = () => void loadPhoto(tail);

	return (
		<HoverCard open={open} onOpenChange={onOpenChange} openDelay={150} closeDelay={80}>
			<HoverCardTrigger asChild>
				<span
					ref={trigger}
					tabIndex={0}
					onPointerEnter={prefetch}
					onFocus={prefetch}
					className={`pointer-events-auto cursor-default ${className ?? ""}`}
				>
					{tail}
				</span>
			</HoverCardTrigger>

			{/* in the body, so it's above the page and doesn't inherit its lowercase text and glow */}
			<HoverCardPortal>
				<HoverCardContent
					side="right"
					align="start"
					sideOffset={12}
					collisionPadding={16}
					className="z-50 w-72 rounded-lg border border-purple-400/25 bg-black/90 p-2 font-mono text-xs text-gray-200 shadow-xl shadow-black/60 backdrop-blur-md"
				>
					<Card tail={tail} />
					<HoverCardArrow className="fill-black/90" width={14} height={7} />
				</HoverCardContent>
			</HoverCardPortal>
		</HoverCard>
	);
};
