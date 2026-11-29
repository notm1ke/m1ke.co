import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function Belize({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="M1 8H31V24H1z" fill="#0f0e91"/>
		<path d="M5,4H27c2.208,0,4,1.792,4,4v1H1v-1c0-2.208,1.792-4,4-4Z" fill="#c82c24"/>
		<path d="M5,23H27c2.208,0,4,1.792,4,4v1H1v-1c0-2.208,1.792-4,4-4Z" fill="#c82c24" transform="rotate(180 16 25.5)"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
		<circle cx="16" cy="16" fill="#fff" r="5"/>
		<circle cx="16" cy="12.5" fill="#4b8a26" r=".5"/>
		<circle cx="14.25" cy="12.969" fill="#4b8a26" r=".5"/>
		<circle cx="12.969" cy="14.25" fill="#4b8a26" r=".5"/>
		<circle cx="12.5" cy="16" fill="#4b8a26" r=".5"/>
		<circle cx="12.969" cy="17.75" fill="#4b8a26" r=".5"/>
		<circle cx="14.25" cy="19.031" fill="#4b8a26" r=".5"/>
		<circle cx="16" cy="19.5" fill="#4b8a26" r=".5"/>
		<circle cx="17.75" cy="19.031" fill="#4b8a26" r=".5"/>
		<circle cx="19.031" cy="17.75" fill="#4b8a26" r=".5"/>
		<circle cx="19.5" cy="16" fill="#4b8a26" r=".5"/>
		<circle cx="19.031" cy="14.25" fill="#4b8a26" r=".5"/>
		<circle cx="17.75" cy="12.969" fill="#4b8a26" r=".5"/>
	</g>
</svg>
	);
};

export default Belize;