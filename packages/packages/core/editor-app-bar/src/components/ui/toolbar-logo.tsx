import * as React from 'react';
import { useState } from 'react';
import { styled, SvgIcon, type SvgIconProps, ToggleButton, type ToggleButtonProps } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

interface StyledRefractionLogoProps extends SvgIconProps {
	showMenuIcon?: boolean;
}

type ToolbarLogoProps = Omit< ToggleButtonProps, 'value' >;

// Written by scripts/build-brand.py.
const SMALL_MARK =
	'M1.6 227.9L128 300.7L254.4 227.9L254.4 73.7L128 -0.8L1.6 73.7ZM238.4 82.9L238.4 192.2L149.1 30.2ZM17.6 82.9L106.9 30.2L17.6 192.2ZM226.2 203.2L191 184L128 64.1L65 184L29.8 203.2L128 25.1ZM174.3 186.7L128 212L81.7 186.7L128 98.5ZM185 199L230 223.5L136 277.7L136 225.8ZM120 225.8L120 277.7L26 223.5L71 199Z';

/**
 * The Refraction logo for small sizes, in the button's own color so it reads on dark and light; on hover it fades into
 * the three bars of a menu icon (see StyledRefractionLogo).
 *
 * @param props The icon's props.
 */
const RefractionLogo = ( props: SvgIconProps ) => {
	return (
		<SvgIcon viewBox="0 0 32 32" { ...props }>
			<g className="rf-logo">
				<path transform="translate(4.4 2.4) scale(0.0907)" d={ SMALL_MARK } />
			</g>
			<g className="rf-menu">
				<circle cx="16" cy="16" r="16" />
				<path d="M22.4 9H9V11.7H22.4V9Z" />
				<path d="M22.4 14.4004H9V17.1004H22.4V14.4004Z" />
				<path d="M22.4 19.6992H9V22.3992H22.4V19.6992Z" />
			</g>
		</SvgIcon>
	);
};

const StyledToggleButton = styled( ToggleButton )( ( { theme } ) => ( {
	padding: 0,
	border: 0,
	color: theme.palette.text.primary,
	'&.MuiToggleButton-root:hover': {
		backgroundColor: 'initial',
	},
	'&.MuiToggleButton-root.Mui-selected': {
		backgroundColor: 'initial',
	},
} ) );

const StyledRefractionLogo = styled( RefractionLogo, {
	shouldForwardProp: ( prop ) => prop !== 'showMenuIcon',
} )< StyledRefractionLogoProps >( ( { theme, showMenuIcon } ) => ( {
	'& .rf-logo, & .rf-menu': {
		transition: 'opacity 0.2s linear, transform 0.2s linear',
		transformBox: 'fill-box',
		transformOrigin: 'center',
	},
	'& .rf-logo': {
		opacity: showMenuIcon ? 0 : 1,
		transform: showMenuIcon ? 'scale(0.8)' : 'none',
	},
	'& .rf-menu': {
		opacity: showMenuIcon ? 1 : 0,
		transform: showMenuIcon ? 'none' : 'scale(0.8)',
		'& path': {
			fill: theme.palette.background.default,
		},
	},
} ) );

export default function ToolbarLogo( props: ToolbarLogoProps ) {
	const [ isHoverState, setIsHoverState ] = useState( false );
	const showMenuIcon = props.selected || isHoverState;

	return (
		<StyledToggleButton
			{ ...props }
			value="selected"
			size="large"
			onMouseEnter={ () => setIsHoverState( true ) }
			onMouseLeave={ () => setIsHoverState( false ) }
		>
			<StyledRefractionLogo
				fontSize="large"
				showMenuIcon={ showMenuIcon }
				titleAccess={ __( 'Refraction Logo', 'refraction' ) }
			/>
		</StyledToggleButton>
	);
}
