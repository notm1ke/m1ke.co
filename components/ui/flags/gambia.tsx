import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function Gambia({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="M1 13H31V19H1z" fill="#0a1488"/>
		<path d="M5,4H27c2.208,0,4,1.792,4,4v6H1v-6c0-2.208,1.792-4,4-4Z" fill="#be2a2c"/>
		<path d="M5,18H27c2.208,0,4,1.792,4,4v6H1v-6c0-2.208,1.792-4,4-4Z" fill="#487730" transform="rotate(180 16 23)"/>
		<path d="M1 12H31V14H1z" fill="#fff"/>
		<path d="M1 18H31V20H1z" fill="#fff"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
	</g>
</svg>
	);
};

export default Gambia;