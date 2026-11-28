import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function Micronesia({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<rect height="24" width="30" fill="#83b2da" rx="4" ry="4" x="1" y="4"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
		<path d="M16 7.63L15.411 9.442 13.505 9.442 15.047 10.563 14.458 12.375 16 11.255 17.542 12.375 16.953 10.563 18.495 9.442 16.589 9.442 16 7.63z" fill="#fff"/>
		<path d="M22.531 16.561L24.256 16 22.531 15.439 22.531 13.625 21.464 15.093 19.739 14.532 20.805 16 19.739 17.468 21.464 16.907 22.531 18.375 22.531 16.561z" fill="#fff"/>
		<path d="M16.953 21.437L17.542 19.625 16 20.745 14.458 19.625 15.047 21.437 13.505 22.558 15.411 22.558 16 24.37 16.589 22.558 18.495 22.558 16.953 21.437z" fill="#fff"/>
		<path d="M10.536 15.093L9.469 13.625 9.469 15.439 7.744 16 9.469 16.561 9.469 18.375 10.536 16.907 12.261 17.468 11.195 16 12.261 14.532 10.536 15.093z" fill="#fff"/>
	</g>
</svg>
	);
};

export default Micronesia;