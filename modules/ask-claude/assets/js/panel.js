import * as React from 'react';
import PropTypes from 'prop-types';
import { __ } from '@wordpress/i18n';
import { Box, Divider, Drawer, IconButton, Link, Stack, Typography } from '@elementor/ui';
import { XIcon } from '@elementor/icons';
import { Composer } from './composer';

/**
 * The Ask Claude panel over the site or wp-admin, opened from the admin bar.
 *
 * @param {Object}   props
 * @param {boolean}  props.open        Whether it is shown.
 * @param {Function} props.onClose     Closes it.
 * @param {string}   props.initialMode The mode to open on (page, section or selected), or null.
 */
export function Panel( { open, onClose, initialMode } ) {
	return (
		<Drawer anchor="right" open={ open } onClose={ onClose } variant="persistent" sx={ { zIndex: 99998 } } PaperProps={ { className: 'rf-ac-panel', sx: { width: 420, maxWidth: '100vw', top: 'var(--wp-admin--admin-bar--height, 32px)', height: 'calc(100% - var(--wp-admin--admin-bar--height, 32px))' }, 'data-ask-claude': 'panel' } }>
			<Stack direction="row" alignItems="center" justifyContent="space-between" sx={ { px: 2, py: 1.5 } }>
				<Typography variant="subtitle1" component="h2">{ __( 'Ask Claude', 'refraction' ) }</Typography>
				<Stack direction="row" alignItems="center" gap={ 1 }>
					<Link href={ `${ window.refractionAskClaude.screen }#requests` } variant="body2" data-ask-claude="to-screen">{ __( 'All requests', 'refraction' ) }</Link>
					<IconButton size="small" onClick={ onClose } aria-label={ __( 'Close', 'refraction' ) }><XIcon fontSize="small" /></IconButton>
				</Stack>
			</Stack>
			<Divider />
			<Box sx={ { p: 2, overflowY: 'auto' } }>
				<Composer open={ open } initialMode={ initialMode } />
			</Box>
		</Drawer>
	);
}

Panel.propTypes = {
	open: PropTypes.bool.isRequired,
	onClose: PropTypes.func.isRequired,
	initialMode: PropTypes.string,
};
