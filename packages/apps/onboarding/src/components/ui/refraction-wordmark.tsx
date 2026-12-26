import * as React from 'react';
import { SvgIcon, type SvgIconProps } from '@elementor/ui';

// Written by scripts/build-brand.py.
const WORD =
	'M14 164V55A41 41 0 0 1 55 14H60A41 41 0 0 1 60 96H48M60 96L100 164M134 136L220 96A48 48 0 1 0 212 147M274 164V44A28 28 0 0 1 302 16H306M252 68H302M334 164V68M334 112A44 44 0 0 1 378 68M496 116A48 48 0 1 1 400 116A48 48 0 1 1 496 116ZM496 68V164M612 82A48 48 0 1 0 612 150M664 30V136A28 28 0 0 0 692 164H696M642 68H692M734 68V164M734 30V30.1M864 116A48 48 0 1 1 768 116A48 48 0 1 1 864 116ZM900 164V68M900 112A44 44 0 0 1 988 112V164';

/**
 * The name Refraction in its own round lettering. Uses currentColor, so it reads on dark and light.
 * @param props
 */
export function RefractionWordmark( props: SvgIconProps ) {
	return (
		<SvgIcon viewBox="0 0 1002 178" { ...props }>
			<path
				fill="none"
				stroke="currentColor"
				strokeWidth="19"
				strokeLinecap="round"
				strokeLinejoin="round"
				d={ WORD }
			/>
		</SvgIcon>
	);
}
