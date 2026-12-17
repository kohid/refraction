import * as React from 'react';
import {
	type BreakpointId,
	useActivateBreakpoint,
	useActiveBreakpoint,
	useBreakpoints,
} from '@refraction/editor-responsive';
import {
	DesktopIcon,
	LaptopIcon,
	MobileLandscapeIcon,
	MobilePortraitIcon,
	TabletLandscapeIcon,
	TabletPortraitIcon,
	WidescreenIcon,
} from '@elementor/icons';
import { Tab, Tabs, Tooltip as BaseTooltip, type TooltipProps } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type ExtendedWindow } from '../../../types';

export default function BreakpointsSwitcher() {
	const breakpoints = useBreakpoints();
	const activeBreakpoint = useActiveBreakpoint();
	const activateBreakpoint = useActivateBreakpoint();

	if ( ! breakpoints.length || ! activeBreakpoint ) {
		return null;
	}

	const onChange = ( _: unknown, value: BreakpointId ) => {
		const extendedWindow = window as unknown as ExtendedWindow;
		const config = extendedWindow?.refractionCommon?.eventsManager?.config;

		if ( config ) {
			extendedWindow.refractionCommon.eventsManager.dispatchEvent( config.names.topBar.responsiveControls, {
				location: config.locations.topBar,
				secondaryLocation: config.secondaryLocations.responsiveControls,
				trigger: config.triggers.click,
				element: config.elements.buttonIcon,
				mode: value,
			} );
		}

		activateBreakpoint( value );
	};

	const colour = colourMap( breakpoints.map( ( b ) => b.id ) );

	return (
		<Tabs
			textColor="inherit"
			value={ activeBreakpoint }
			onChange={ onChange }
			aria-label={ __( 'Switch Device', 'refraction' ) }
			sx={ {
				minHeight: 0,
				p: '4px',
				borderRadius: '10px',
				backgroundColor: 'rgba(0, 0, 0, 0.18)',
				'& .MuiTabs-indicator': { display: 'none' },
				'& .MuiTabs-flexContainer': { gap: '2px', alignItems: 'center' },
			} }
		>
			{ breakpoints.map( ( { id, label, type, width } ) => {
				const Icon = iconsMap[ id ] || MobilePortraitIcon;
				const isActive = id === activeBreakpoint;
				const c = `var(--rf-er-c-${ id }, ${ colour[ id ] })`;
				// The size being edited says its name (Desktop) or its width (393); the others are coloured dots.
				const caption = 'max-width' === type && width ? String( width ) : label;

				const title = labelsMap[ type || 'default' ]
					.replace( '%s', label )
					.replace( '%d', width?.toString() || '' );

				return (
					<Tab
						value={ id }
						key={ id }
						aria-label={ title }
						disableRipple
						icon={
							<Tooltip title={ title }>
								{ isActive ? (
									<span
										style={ {
											display: 'inline-flex',
											alignItems: 'center',
											gap: 7,
											lineHeight: 1,
										} }
									>
										<span
											aria-hidden="true"
											style={ {
												width: 8,
												height: 8,
												borderRadius: '50%',
												background: c,
												boxShadow: `0 0 0 3px color-mix(in srgb, ${ c } 30%, transparent)`,
											} }
										/>
										<Icon fontSize="small" />
										<span
											style={ {
												fontSize: 13,
												fontWeight: 600,
												fontVariantNumeric: 'tabular-nums',
											} }
										>
											{ caption }
										</span>
									</span>
								) : (
									<span
										aria-hidden="true"
										style={ {
											display: 'block',
											width: 8,
											height: 8,
											borderRadius: '50%',
											background: c,
										} }
									/>
								) }
							</Tooltip>
						}
						sx={ {
							minWidth: 'auto',
							minHeight: 32,
							height: 32,
							px: isActive ? 1.25 : 1,
							borderRadius: '7px',
							opacity: 1,
							color: isActive ? 'common.white' : 'inherit',
							backgroundColor: isActive ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
							'&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
						} }
						data-testid={ `switch-device-to-${ id }` }
					/>
				);
			} ) }
		</Tabs>
	);
}

// The same spectrum as modules/editor-refresh/assets/js/devices.js, for when its colours are not written yet.
const SPECTRUM = [ '#6D5BF5', '#3D7BF7', '#12A3C9', '#18A86B', '#8DB31A', '#E6B312', '#F07B22', '#E5484D' ];

function colourMap( ids: string[] ): Record< string, string > {
	const sizes = ids.filter( ( id ) => 'widescreen' !== id );
	const map: Record< string, string > = { widescreen: '#9B4DDB' };

	sizes.forEach( ( id, i ) => {
		const at =
			sizes.length <= SPECTRUM.length ? i : Math.round( ( i * ( SPECTRUM.length - 1 ) ) / ( sizes.length - 1 ) );
		map[ id ] = SPECTRUM[ Math.min( at, SPECTRUM.length - 1 ) ];
	} );

	return map;
}

function Tooltip( props: TooltipProps ) {
	return (
		<BaseTooltip
			PopperProps={ {
				sx: {
					'&.MuiTooltip-popper .MuiTooltip-tooltip.MuiTooltip-tooltipPlacementBottom': {
						mt: 2.5,
					},
				},
			} }
			{ ...props }
		/>
	);
}

const iconsMap = {
	widescreen: WidescreenIcon,
	desktop: DesktopIcon,
	laptop: LaptopIcon,
	tablet_extra: TabletLandscapeIcon,
	tablet: TabletPortraitIcon,
	mobile_extra: MobileLandscapeIcon,
	mobile: MobilePortraitIcon,
	phone_lg: MobilePortraitIcon,
	phone_md: MobilePortraitIcon,
	phone_sm: MobilePortraitIcon,
	phone_xs: MobilePortraitIcon,
};

const labelsMap = {
	default: '%s',
	// translators: %s: Breakpoint label, %d: Breakpoint size.
	'min-width': __( '%s (%dpx and up)', 'refraction' ),

	// translators: %s: Breakpoint label, %d: Breakpoint size.
	'max-width': __( '%s (up to %dpx)', 'refraction' ),
} as const;
