import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function Seychelles({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="M2.668,27.238c.658,.475,1.459,.762,2.332,.762H27c2.209,0,4-1.791,4-4v-4.857L2.668,27.238Z" fill="#357939"/>
		<path d="M12,4H5c-2.209,0-4,1.791-4,4V24c0,.874,.288,1.676,.764,2.334L12,4Z" fill="#0e2a69"/>
		<path d="M2.125,26.772L23,4H12L1.764,26.334c.111,.154,.23,.302,.362,.438Z" fill="#f7d45d"/>
		<path d="M2.541,27.133L31,11.125v-3.125c0-2.209-1.791-4-4-4h-4L2.125,26.772c.128,.132,.271,.247,.416,.361Z" fill="#c23635"/>
		<path d="M3.069,27.483l27.931-6.983V11.125L2.541,27.133c.166,.131,.342,.246,.528,.35Z" fill="#fff"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
	</g>
</svg>
	);
};

export default Seychelles;