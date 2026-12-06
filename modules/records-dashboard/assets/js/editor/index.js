import './collection-fields';
import './sidebar-parts';

refractionCommon.elements.$window.on( 'refraction/nested-element-type-loaded', async () => {
	new ( await import( './module' ) ).default();
} );
