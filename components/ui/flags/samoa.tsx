import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function Samoa({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<rect height="24" width="30" fill="#be2a2c" rx="4" ry="4" x="1" y="4"/>
		<path d="M5,4h11v12H1V8c0-2.208,1.792-4,4-4Z" fill="#0c267b"/>
		<path d="M9.341 13.625L8.983 12.523 8.625 13.625 7.467 13.625 8.404 14.306 8.046 15.407 8.983 14.727 9.92 15.407 9.562 14.306 10.499 13.625 9.341 13.625z" fill="#fff"/>
		<path d="M5.934 9.011L5.647 8.129 5.361 9.011 4.434 9.011 5.184 9.555 4.897 10.437 5.647 9.892 6.397 10.437 6.11 9.555 6.86 9.011 5.934 9.011z" fill="#fff"/>
		<path d="M8.52 6.826L8.233 7.707 8.983 7.163 9.733 7.707 9.446 6.826 10.196 6.281 9.269 6.281 8.983 5.4 8.697 6.281 7.77 6.281 8.52 6.826z" fill="#fff"/>
		<path d="M12.829 9.011L13.532 8.501 12.663 8.501 12.395 7.675 12.126 8.501 11.257 8.501 11.96 9.011 11.692 9.838 12.395 9.327 13.097 9.838 12.829 9.011z" fill="#fff"/>
		<path d="M10.83 11.029L10.651 10.478 10.472 11.029 9.893 11.029 10.361 11.369 10.182 11.92 10.651 11.58 11.119 11.92 10.94 11.369 11.409 11.029 10.83 11.029z" fill="#fff"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
	</g>
</svg>
	);
};

export default Samoa;