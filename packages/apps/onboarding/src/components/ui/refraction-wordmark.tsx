import * as React from 'react';
import { SvgIcon, type SvgIconProps } from '@elementor/ui';

// Written by scripts/build-brand.py.
const WORD =
	'M14 164L14 14L90 59L14 104M52 82L90 164M124 114L202 114L202 87L163 64L124 87L124 141L163 164L202 141M252 164L252 37L288 16M230 64L282 64M316 164L316 64M316 91L360 65M470 164L470 64M470 87L431 64L392 87L392 141L431 164L470 141M582 87L543 64L504 87L504 141L543 164L582 141M630 26L630 141L666 162M608 64L660 64M696 164L696 64M696 38L696 20M730 141L730 87L769 64L808 87L808 141L769 164ZM842 164L842 64M842 87L881 64L920 87L920 164';

/**
 * The name Refraction in the logo's own lettering. Uses currentColor, so it reads on dark and light.
 * @param props
 */
export function RefractionWordmark( props: SvgIconProps ) {
	return (
		<SvgIcon viewBox="0 0 934 178" { ...props }>
			<path fill="none" stroke="currentColor" strokeWidth="17" strokeMiterlimit="10" d={ WORD } />
		</SvgIcon>
	);
}
