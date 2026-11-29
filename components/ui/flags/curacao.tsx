import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function Curacao({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<rect height="24" width="30" fill="#012680" rx="4" ry="4" strokeWidth="0" x="1" y="4"/>
		<path d="M1 19H31V22H1z" fill="#fae90b" strokeWidth="0"/>
		<path d="m27,4H5c-2.2091,0-4,1.7908-4,4v16c0,2.2092,1.7909,4,4,4h22c2.2092,0,4-1.7908,4-4V8c0-2.2092-1.7908-4-4-4Zm3,20c0,1.6543-1.3457,3-3,3H5c-1.6543,0-3-1.3457-3-3V8c0-1.6543,1.3457-3,3-3h22c1.6543,0,3,1.3457,3,3v16Z" opacity=".15" strokeWidth="0"/>
		<path d="m27,5H5c-1.6569,0-3,1.3431-3,3v1c0-1.6569,1.3431-3,3-3h22c1.6569,0,3,1.3431,3,3v-1c0-1.6569-1.3431-3-3-3Z" fill="#fff" opacity=".2" strokeWidth="0"/>
		<path d="M11.3742 14.0242L13.0369 12.8443 10.9809 12.8443 10.3115 10.8361 9.6421 12.8443 7.5861 12.8443 9.2488 14.0242 8.5902 16 10.3115 14.7784 12.0328 16 11.3742 14.0242z" fill="#fff" strokeWidth="0"/>
		<path d="M6.8095 9.6539L8.0881 8.7561 6.5102 8.7561 6.0082 7.25 5.5251 8.7561 4 8.7561 5.2398 9.6456 4.7889 11.0512 4.7172 11.123 6.0221 10.2068 7.2992 11.123 6.8095 9.6539z" fill="#fff" strokeWidth="0"/>
	</g>
</svg>
	);
};

export default Curacao;