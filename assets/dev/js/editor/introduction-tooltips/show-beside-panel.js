/**
 * Shows a tip on the page's side of the settings panel, its arrow at the control it speaks of. The panel sits at the
 * right edge since 0.186.0; a tip that always opened to its right had no room there and covered the settings.
 *
 * @param {Object}  tooltip The Introduction.
 * @param {Element} target  The control.
 */
export default function showBesidePanel( tooltip, target ) {
	const panel = document.querySelector( '#refraction-panel' ).getBoundingClientRect();
	const before = panel.left + ( panel.width / 2 ) > window.innerWidth / 2;
	const dialog = tooltip.getDialog();

	dialog.setSettings( 'position', {
		my: before ? 'right-12 top' : 'left+12 top',
		at: before ? 'left top-10' : 'right top-10',
	} );
	dialog.getElements( 'widget' ).toggleClass( 'rf-tip--before', before ).toggleClass( 'rf-tip--after', ! before );

	tooltip.show( target );
}
