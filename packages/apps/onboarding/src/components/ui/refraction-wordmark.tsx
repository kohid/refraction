import * as React from 'react';
import { SvgIcon, type SvgIconProps } from '@elementor/ui';

// Written by scripts/build-brand.py.
const WORD =
	'M14 164V14H56A42 42 0 0 1 56 98H14M60 98L102 164M144 116H248A52 52 0 1 0 234 152M290 164V48A34 34 0 0 1 324 14M290 68H326M368 164V68M368 114A46 46 0 0 1 414 68M558 116A52 52 0 1 1 454 116A52 52 0 1 1 558 116ZM558 66V164M690 80A52 52 0 1 0 690 152M734 30V130A34 34 0 0 0 768 164M734 68H770M814 68V164M814 32V32.1M960 116A52 52 0 1 1 856 116A52 52 0 1 1 960 116ZM1002 164V68M1002 114A46 46 0 0 1 1094 114V164';

/**
 * The name Refraction in its own round lettering. Uses currentColor, so it reads on dark and light.
 * @param props
 */
export function RefractionWordmark( props: SvgIconProps ) {
	return (
		<SvgIcon viewBox="0 0 1108 178" { ...props }>
			<path
				fill="none"
				stroke="currentColor"
				strokeWidth="15"
				strokeLinecap="round"
				strokeLinejoin="round"
				d={ WORD }
			/>
		</SvgIcon>
	);
}
