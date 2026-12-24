/**
 * What the plugin's package leaves out of the built files, so the download stays small (scripts/test-package.mjs checks
 * the result).
 */

/**
 * The editor packages something in the plugin loads (Editor_Loader::EXTENSIONS and its environment, the packages the
 * agents, audits, editor-app-bar and site-navigation modules add, wp-admin, the app and Ask Claude) and what they need.
 * The others belong to the editor Refraction does not have (atomic elements, components, variables, MCP in the browser):
 * they are built, but nothing asks for them. Editor_Loader skips a package whose files are not there.
 */
export const SHIPPED_PACKAGES = [
	'editor',
	'editor-agents',
	'editor-app-bar',
	'editor-audits',
	'editor-current-user',
	'editor-documents',
	'editor-elements',
	'editor-elements-panel',
	'editor-floating-panels',
	'editor-notifications',
	'editor-panels',
	'editor-props',
	'editor-responsive',
	'editor-site-navigation',
	'editor-site-settings',
	'editor-styles',
	'editor-ui',
	'editor-v1-adapters',
	'env',
	'events',
	'http-client',
	'icons',
	'locations',
	'menus',
	'query',
	'schema',
	'session',
	'store',
	'ui',
	'utils',
];

/** Font formats only browsers older than WordPress supports ask for; the woff2, woff and ttf files stay. */
const OLD_FONT = /^assets\/lib\/font-awesome\/(?:web)?fonts\/.*\.(?:eot|svg|otf)$/;

const UNMINIFIED = /^assets\/.*(?<!\.min)\.(?:js|css)$/;

const PACKAGE = /^assets\/js\/packages\/([^/]+)\//;

/**
 * @param {string[]} files The files chosen for the package (posix paths from the plugin's root).
 * @return {string[]} The same without unused editor packages, unminified twins (Utils::is_script_debug() then loads the
 * minified ones even with SCRIPT_DEBUG on) and old fonts.
 */
export function withoutUnused( files ) {
	const all = new Set( files );

	return files.filter( ( file ) => {
		const name = file.match( PACKAGE )?.[ 1 ];

		if ( ( name && ! SHIPPED_PACKAGES.includes( name ) ) || OLD_FONT.test( file ) ) {
			return false;
		}

		return ! ( UNMINIFIED.test( file ) && all.has( file.replace( /\.(js|css)$/, '.min.$1' ) ) );
	} );
}
