import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function ElSalvador({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<path d="M1 11H31V21H1z" fill="#fff"/>
		<path d="M5,4H27c2.208,0,4,1.792,4,4v4H1v-4c0-2.208,1.792-4,4-4Z" fill="#1c44a6"/>
		<path d="M5,20H27c2.208,0,4,1.792,4,4v4H1v-4c0-2.208,1.792-4,4-4Z" fill="#1c44a6" transform="rotate(180 16 24)"/>
		<path d="M27,4H5c-2.209,0-4,1.791-4,4V24c0,2.209,1.791,4,4,4H27c2.209,0,4-1.791,4-4V8c0-2.209-1.791-4-4-4Zm3,20c0,1.654-1.346,3-3,3H5c-1.654,0-3-1.346-3-3V8c0-1.654,1.346-3,3-3H27c1.654,0,3,1.346,3,3V24Z" opacity=".15"/>
		<path d="M15.429,15.299l-1.162-1.307s-.184,2.401,.174,2.982l.988-1.675Z" fill="#1c44a6"/>
		<path d="M15.129,16.228l-1.53-.997s-.126,1.801,.542,2.072l.988-1.075Z" fill="#1c44a6"/>
		<path d="M16.571,15.299l1.162-1.307s.184,2.401-.174,2.982l-.988-1.675Z" fill="#1c44a6"/>
		<path d="M16.871,16.228l1.53-.997s.126,1.801-.542,2.072l-.988-1.075Z" fill="#1c44a6"/>
		<path d="M16,19.541c-1.953,0-3.541-1.588-3.541-3.541s1.588-3.541,3.541-3.541,3.541,1.588,3.541,3.541-1.588,3.541-3.541,3.541Zm0-6.563c-1.667,0-3.022,1.356-3.022,3.022s1.356,3.022,3.022,3.022,3.022-1.356,3.022-3.022-1.356-3.022-3.022-3.022Z" fill="#f7cf46"/>
		<path d="M16 13.806L13.911 17.424 18.089 17.424 16 13.806z" fill="#fff"/>
		<path d="M18.538,17.684h-5.075l2.538-4.395,2.538,4.395Zm-4.178-.519h3.28l-1.64-2.84-1.64,2.84Z" fill="#f7cf46"/>
		<path d="M27,5H5c-1.657,0-3,1.343-3,3v1c0-1.657,1.343-3,3-3H27c1.657,0,3,1.343,3,3v-1c0-1.657-1.343-3-3-3Z" fill="#fff" opacity=".2"/>
	</g>
</svg>
	);
};

export default ElSalvador;