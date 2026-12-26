import * as React from 'react';
import { SvgIcon, type SvgIconProps } from '@elementor/ui';

// Written by scripts/build-brand.py.
const SMALL_MARK =
	'M1.6 227.9L128 300.7L254.4 227.9L254.4 73.7L128 -0.8L1.6 73.7ZM238.4 82.9L238.4 192.2L149.1 30.2ZM17.6 82.9L106.9 30.2L17.6 192.2ZM226.2 203.2L191 184L128 64.1L65 184L29.8 203.2L128 25.1ZM174.3 186.7L128 212L81.7 186.7L128 98.5ZM185 199L230 223.5L136 277.7L136 225.8ZM120 225.8L120 277.7L26 223.5L71 199Z';

/**
 * The Refraction logo for small sizes. Uses currentColor, so it reads on dark and light.
 * @param props
 */
export const RefractionIcon = React.forwardRef< SVGSVGElement, SvgIconProps >( ( props, ref ) => {
	return (
		<SvgIcon viewBox="-22 0 300 300" { ...props } ref={ ref }>
			<path fill="currentColor" d={ SMALL_MARK } />
		</SvgIcon>
	);
} );

RefractionIcon.displayName = 'RefractionIcon';
