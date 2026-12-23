/**
 * The Draco loader of three.js names five decoder files next to itself with `new URL( ..., import.meta.url )`; Vite would copy
 * them all (1.3 MB) into assets/js/assets. The two that are used are in assets/lib/draco and their address is given at
 * run time (modules/build-scene/assets/js/load-model.js), so the names are taken out.
 */
export function dracoFilesPlugin() {
	return {
		name: 'refraction-draco-files',
		enforce: 'pre',
		transform( code, id ) {
			if ( ! /three\/examples\/jsm\/loaders\/DRACOLoader\.js/.test( id ) ) {
				return null;
			}

			return { code: code.replace( /new URL\( '[^']+', import\.meta\.url \)\.toString\(\)/g, "''" ), map: null };
		},
	};
}
