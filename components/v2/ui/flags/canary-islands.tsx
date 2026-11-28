import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function CanaryIslands({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="M10 4H22V28H10z" fill="#0868a9" strokeWidth="0"/>
		<path d="m5,4h6v24h-6c-2.2077,0-4-1.7923-4-4V8c0-2.2077,1.7923-4,4-4Z" fill="#fff" strokeWidth="0"/>
		<path d="m25,4h6v24h-6c-2.2077,0-4-1.7923-4-4V8c0-2.2077,1.7923-4,4-4Z" fill="#ffcc01" strokeWidth="0" transform="rotate(180 26 16)"/>
		<path d="m27,4H5c-2.2091,0-4,1.7908-4,4v16c0,2.2092,1.7909,4,4,4h22c2.2092,0,4-1.7908,4-4V8c0-2.2092-1.7908-4-4-4Zm3,20c0,1.6543-1.3457,3-3,3H5c-1.6543,0-3-1.3457-3-3V8c0-1.6543,1.3457-3,3-3h22c1.6543,0,3,1.3457,3,3v16Z" opacity=".15" strokeWidth="0"/>
		<path d="m27,5H5c-1.6569,0-3,1.3431-3,3v1c0-1.6569,1.3431-3,3-3h22c1.6569,0,3,1.3431,3,3v-1c0-1.6569-1.3431-3-3-3Z" fill="#fff" opacity=".2" strokeWidth="0"/>
	</g>
</svg>
	);
};

export default CanaryIslands;