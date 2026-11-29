import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function GuineaBissau({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="m27,4h-15v12h19v-8c0-2.2092-1.7908-4-4-4Z" fill="#fdd310" strokeWidth="0"/>
		<path d="m12,16v12h15c2.2092,0,4-1.7908,4-4v-8H12Z" fill="#049f48" strokeWidth="0"/>
		<path d="m5,4h8v24H5c-2.2077,0-4-1.7923-4-4V8c0-2.2077,1.7923-4,4-4Z" fill="#cf0922" strokeWidth="0"/>
		<path d="m27,4H5c-2.2091,0-4,1.7908-4,4v16c0,2.2092,1.7909,4,4,4h22c2.2092,0,4-1.7908,4-4V8c0-2.2092-1.7908-4-4-4Zm3,20c0,1.6543-1.3457,3-3,3H5c-1.6543,0-3-1.3457-3-3V8c0-1.6543,1.3457-3,3-3h22c1.6543,0,3,1.3457,3,3v16Z" opacity=".15" strokeWidth="0"/>
		<path d="m27,5H5c-1.6569,0-3,1.3431-3,3v1c0-1.6569,1.3431-3,3-3h22c1.6569,0,3,1.3431,3,3v-1c0-1.6569-1.3431-3-3-3Z" fill="#fff" opacity=".2" strokeWidth="0"/>
		<path d="M9.6449 19.6853L8.7301 16.87 11.125 15.13 8.1648 15.13 7.25 12.3147 6.3352 15.13 3.375 15.13 5.7699 16.87 4.8551 19.6853 4.8551 19.6853 4.8551 19.6853 4.8551 19.6853 4.8551 19.6853 7.25 17.9454 9.6449 19.6853 9.6449 19.6853 9.6449 19.6853 9.6449 19.6853 9.6449 19.6853z" strokeWidth="0"/>
	</g>
</svg>
	);
};

export default GuineaBissau;