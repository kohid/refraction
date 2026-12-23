/**
 * The groups of the open section in the settings panel, for the check scripts: tall ones open and close, small ones are
 * always shown under their heading (0.204.0, assets/dev/js/editor/regions/panel/pages/section-size.js). A check asks for
 * a group by name and does not care which kind it is.
 */

/** The groups shown, in order, by name (without the "N set" count). */
export const groupNames = ( page ) => page.$$eval( '.rf-grp__label, .rf-group-title .refraction-control-title', ( els ) => els.filter( ( e ) => e.offsetParent ).map( ( e ) => e.textContent.trim() ) );

/** Shows a group's settings: opens it when it is closed. Fails when there is no group of that name. */
export async function openGroup( page, name ) {
	if ( ! ( await groupNames( page ) ).some( ( n ) => n.startsWith( name ) ) ) {
		throw new Error( `no settings group "${ name }"; there are: ${ ( await groupNames( page ) ).join( ', ' ) }` );
	}

	const closed = page.locator( '.rf-grp:not(.is-open):visible .rf-grp__head', { hasText: name } ).first();

	if ( await closed.count() ) {
		await closed.click();
		await page.waitForTimeout( 400 );
	}
}
