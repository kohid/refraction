/**
 * Edit Mode refresh: see modules/editor-refresh/module.php.
 */
import { paint } from './devices';
import { initPanel, schedule } from './panel';
import { drawRail, updateRail, drawFrame, drawCrumbs, drawSiteMenu, structureOpen, fitCanvas } from './chrome';
import { initPalette } from './palette';
import { initDock, onDockChange } from './dock';
import { drawTabs, updateTabs } from './tabs';

function start() {
	document.body.classList.add( 'rf-er' );

	paint();
	initDock();
	drawRail();
	drawTabs();
	drawFrame();
	fitCanvas();
	drawCrumbs();
	initPanel();
	initPalette();

	let pending = 0;
	const refresh = () => {
		if ( pending ) {
			return;
		}

		pending = requestAnimationFrame( () => {
			pending = 0;
			updateRail();
			updateTabs();
			drawCrumbs();
			drawSiteMenu();
			schedule();
		} );
	};

	onDockChange( refresh );
	$e.commands.on( 'run:after', refresh );
	$e.routes.on( 'run:after', refresh );

	refraction.channels.deviceMode.on( 'change', () => {
		drawFrame();
		fitCanvas();
		refresh();
	} );

	// Structure closed from its own close button: the rail follows.
	const navigator = document.getElementById( 'refraction-navigator' );

	if ( navigator ) {
		// However Structure opens (its top bar button, a shortcut, its last state), it docks in its column.
		const follow = () => {
			const open = !! refraction.navigator?.isOpen?.();

			if ( open !== structureOpen() ) {
				document.body.classList.toggle( 'rf-er-structure', open );
				updateRail();
				updateTabs();
			}
		};

		new MutationObserver( follow ).observe( navigator, { attributes: true, attributeFilter: [ 'style', 'class' ] } );
		follow();
	}

	// Site Settings menu items are drawn after the route runs.
	const panel = document.getElementById( 'refraction-panel' );

	if ( panel ) {
		new MutationObserver( () => drawSiteMenu() ).observe( panel, { childList: true, subtree: true } );
	}
}

if ( window.refraction?.config && document.getElementById( 'refraction-panel' ) && window.$e ) {
	start();
} else {
	window.addEventListener( 'refraction/init', () => setTimeout( start, 0 ), { once: true } );
}
