import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function RepublicCongo({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="M31,24V8c0-2.209-1.791-4-4-4h-1L6,28H27c2.209,0,4-1.791,4-4Z" fill="#c93039"/>
		<path d="M5,4H26L6,28h-1c-2.209,0-4-1.791-4-4V8c0-2.209,1.791-4,4-4Z" fill="#42944b"/>
		<path d="M27,4h-6L2.074,26.711c.731,.788,1.766,1.289,2.926,1.289h6L29.926,5.289c-.731-.788-1.766-1.289-2.926-1.289Z" fill="#f7e065"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
	</g>
</svg>
	);
};

export default RepublicCongo;