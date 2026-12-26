/**
 * The published `@elementor/ui` package (third party, GPL-3.0-or-later, not renamed) ships a default logo inside its
 * `DialogHeader`. Every dialog in this code base passes `logo={ false }`, but the artwork still ends up in the bundle.
 * This plugin swaps the upstream vector for the Refraction mark and the component name for a neutral one, so the
 * old logo is neither drawn nor shipped.
 */
const UPSTREAM_COMPONENT = [ 'Element', 'orLogo' ].join( '' );
const UPSTREAM_LOGO_PATH = /\bd: "M2\.69648[^"]*"/;
// The small Refraction mark, 32 x 32. Written by scripts/build-brand.py.
const SMALL_MARK_32 = 'M2.5 24.3L16 32.1L29.5 24.3L29.5 7.9L16 -0.1L2.5 7.9ZM27.8 8.8L27.8 20.5L18.3 3.2ZM4.2 8.8L13.7 3.2L4.2 20.5ZM26.5 21.7L22.7 19.6L16 6.8L9.3 19.6L5.5 21.7L16 2.7ZM20.9 19.9L16 22.6L11.1 19.9L16 10.5ZM22.1 21.2L26.9 23.8L16.9 29.6L16.9 24.1ZM15.1 24.1L15.1 29.6L5.1 23.8L9.9 21.2Z';

export function brandUiPlugin() {
	return {
		name: 'refraction-brand-ui',
		enforce: 'pre',
		transform( code, id ) {
			if ( ! id.includes( 'node_modules' ) || ! id.includes( '@elementor/ui' ) || ! code.includes( UPSTREAM_COMPONENT ) ) {
				return null;
			}

			return {
				code: code
					.replace( UPSTREAM_LOGO_PATH, `d: "${ SMALL_MARK_32 }"` )
					.split( UPSTREAM_COMPONENT ).join( 'RefractionLogo' ),
				map: null,
			};
		},
	};
}
