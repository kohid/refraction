import * as React from 'react';
import { type SvgIcon } from '@elementor/ui';

import { RefractionIcon } from '../../components/ui/refraction-icon';

const RefractionLogoIcon = React.forwardRef< SVGSVGElement, React.ComponentProps< typeof SvgIcon > >(
	( props, ref ) => <RefractionIcon { ...props } ref={ ref } />
);

export default RefractionLogoIcon;
