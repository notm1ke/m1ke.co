import React, {SVGProps} from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
	secondaryfill?: string;
	strokewidth?: number;
	title?: string;
}

function NetherlandsAntilles({fill = 'currentColor', secondaryfill, title = 'badge 13', ...props}: IconProps) {
	secondaryfill = secondaryfill || fill;

	return (
		<svg height="32" width="32" {...props} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
	<title>{title}</title>
	<g>
		<rect height="24" width="30" fill="#fff" rx="4" ry="4" strokeWidth="0" x="1" y="4"/>
		<path d="M12 4H20V28H12z" fill="#dd1216" strokeWidth="0"/>
		<path d="M12 1H20V31H12z" fill="#022588" strokeWidth="0" transform="rotate(90 16 16)"/>
		<path d="m27,4H5c-2.2091,0-4,1.7908-4,4v16c0,2.2092,1.7909,4,4,4h22c2.2092,0,4-1.7908,4-4V8c0-2.2092-1.7908-4-4-4Zm3,20c0,1.6543-1.3457,3-3,3H5c-1.6543,0-3-1.3457-3-3V8c0-1.6543,1.3457-3,3-3h22c1.6543,0,3,1.3457,3,3v16Z" opacity=".15" strokeWidth="0"/>
		<path d="m27,5H5c-1.6569,0-3,1.3431-3,3v1c0-1.6569,1.3431-3,3-3h22c1.6569,0,3,1.3431,3,3v-1c0-1.6569-1.3431-3-3-3Z" fill="#fff" opacity=".2" strokeWidth="0"/>
		<path id="1727253951348-4150149_a" d="m14.6747,19.5135l-.5955-.4791-.5923.4599.2351-.709-.5953-.4791h.7153l.2507-.709.2277.709h.7227l-.573.4791.2047.7282Z" fill="#fff" fillRule="evenodd" strokeWidth="0"/>
		<path id="1727253951348-4150149_a-2" d="m18.5072,19.5135l-.5955-.4791-.5923.4599.2351-.709-.5953-.4791h.7153l.2507-.709.2277.709h.7227l-.573.4791.2047.7282Z" fill="#fff" fillRule="evenodd" strokeWidth="0"/>
		<path id="1727253951348-4150149_a-3" d="m14.6747,14.4029l-.5955-.4791-.5923.4599.2351-.709-.5953-.4791h.7153l.2507-.709.2277.709h.7227l-.573.4791.2047.7282Z" fill="#fff" fillRule="evenodd" strokeWidth="0"/>
		<path id="1727253951348-4150149_a-4" d="m18.3541,14.4029l-.5955-.4791-.5923.4599.2351-.709-.5953-.4791h.7153l.2507-.709.2277.709h.7227l-.573.4791.2047.7282Z" fill="#fff" fillRule="evenodd" strokeWidth="0"/>
		<path id="1727253951348-4150149_a-5" d="m11.4783,16.9583l-.5955-.4791-.5923.4599.2351-.709-.5953-.4791h.7153l.2507-.709.2277.709h.7227l-.573.4791.2047.7282Z" fill="#fff" fillRule="evenodd" strokeWidth="0"/>
		<path id="1727253951348-4150149_a-6" d="m21.7014,16.9584l-.5955-.4791-.5923.4599.2351-.709-.5953-.4791h.7153l.2507-.709.2277.709h.7227l-.573.4791.2047.7282Z" fill="#fff" fillRule="evenodd" strokeWidth="0"/>
	</g>
</svg>
	);
};

export default NetherlandsAntilles;