/**
 * Runs a module's editor set-up once the editor has opened its document (the `refraction/init` event), or at once
 * when that has already happened (0.178.2). A script that loads after the event, as on sites whose scripts are
 * deferred or combined by an optimisation plugin, never heard it, and its panel buttons (Organic FX "Upload or
 * manage", Connector pickers, ...) did nothing.
 *
 * @param {Function} setUp Called once, with no arguments.
 */
export default function whenEditorReady( setUp ) {
	let done = false;
	const run = () => {
		if ( ! done ) {
			done = true;
			setUp();
		}
	};

	if ( window.refraction?.documents?.getCurrent?.()?.container ) {
		run();

		return;
	}

	window.addEventListener( 'refraction/init', run, { once: true } );
}
