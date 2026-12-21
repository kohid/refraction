// Screen sizes: their order (largest first), their colours and the words for the widths a change reaches.
// The colours run through the spectrum from the largest size to the smallest, so neighbours look related and the
// phone end is always warm. They are written as CSS variables on <html> (`--rf-er-c-<device>`), which the panel's
// stylesheet and the top bar's React switcher read; `--rf-er-dev` on <body> is the size being edited.
const { __, sprintf } = wp.i18n;

// Desktop first, then down to the smallest phone. Widescreen, when on, takes the extra violet in front.
const SPECTRUM = [ '#6D5BF5', '#3D7BF7', '#12A3C9', '#18A86B', '#8DB31A', '#E6B312', '#F07B22', '#E5484D' ];
const WIDESCREEN = '#9B4DDB';

// @return {Array<{id: string, label: string, value: number, direction: string}>} Largest first.
export function devices() {
	const active = refraction.config.responsive.activeBreakpoints || {};
	const list = Object.entries( active ).map( ( [ id, bp ] ) => ( { id, label: bp.label, value: Number( bp.value ), direction: bp.direction } ) );
	const wide = list.filter( ( d ) => 'min' === d.direction );
	const small = list.filter( ( d ) => 'min' !== d.direction ).sort( ( a, b ) => b.value - a.value );

	return [ ...wide, { id: 'desktop', label: __( 'Desktop', 'refraction' ), value: 0, direction: '' }, ...small ];
}

// @return {Object<string, string>} device id => colour.
export function colours() {
	const list = devices().filter( ( d ) => 'min' !== d.direction );
	const map = {};

	list.forEach( ( d, i ) => {
		// More sizes than colours: spread the spectrum over them.
		const at = list.length <= SPECTRUM.length ? i : Math.round( i * ( SPECTRUM.length - 1 ) / ( list.length - 1 ) );
		map[ d.id ] = SPECTRUM[ Math.min( at, SPECTRUM.length - 1 ) ];
	} );

	devices().filter( ( d ) => 'min' === d.direction ).forEach( ( d ) => {
		map[ d.id ] = WIDESCREEN;
	} );

	return map;
}

// Each size's device icon (every phone size shows the phone).
const ICONS = {
	widescreen: 'rficon-device-wide',
	desktop: 'rficon-device-desktop',
	laptop: 'rficon-device-laptop',
	tablet_extra: 'rficon-device-tablet',
	tablet: 'rficon-device-tablet',
};

export const iconOf = ( id ) => ICONS[ id ] || 'rficon-device-mobile';

export function current() {
	return refraction.channels.deviceMode.request( 'currentMode' ) || 'desktop';
}

// Short name for a size: "Desktop", or its width ("393 px").
export function shortName( id ) {
	const d = devices().find( ( x ) => x.id === id );

	if ( ! d || 'desktop' === id ) {
		return __( 'Desktop', 'refraction' );
	}

	return sprintf( /* Translators: %d: width in pixels. */ __( '%d px', 'refraction' ), d.value );
}

// The widths a change made on this size reaches, for the frame's label.
export function reach( id ) {
	const list = devices();
	const d = list.find( ( x ) => x.id === id );

	if ( ! d ) {
		return '';
	}

	if ( 'min' === d.direction ) {
		return sprintf( /* Translators: 1: size name, 2: width. */ __( '%1$s, %2$d px and wider', 'refraction' ), d.label, d.value );
	}

	const small = list.filter( ( x ) => 'max' === x.direction );

	if ( 'desktop' === id ) {
		const wide = list.find( ( x ) => 'min' === x.direction );
		const from = small.length ? small[ 0 ].value + 1 : 0;

		if ( wide ) {
			return sprintf( /* Translators: 1: smallest width, 2: largest width. */ __( 'Desktop, %1$d to %2$d px', 'refraction' ), from, wide.value - 1 );
		}

		return from
			? sprintf( /* Translators: %d: width. */ __( 'Desktop, %d px and wider', 'refraction' ), from )
			: __( 'Desktop, every width', 'refraction' );
	}

	const next = small[ small.indexOf( d ) + 1 ];

	return next
		? sprintf( /* Translators: 1: size name, 2: smallest width, 3: largest width. */ __( '%1$s, %2$d to %3$d px', 'refraction' ), d.label, next.value + 1, d.value )
		: sprintf( /* Translators: 1: size name, 2: width. */ __( '%1$s, %2$d px and narrower', 'refraction' ), d.label, d.value );
}

// The setting's name for a size: `size` on Desktop, `size_mobile` on Mobile.
export function settingName( base, id ) {
	return 'desktop' === id ? base : base + '_' + id;
}

export function paint() {
	const root = document.documentElement.style;

	Object.entries( colours() ).forEach( ( [ id, c ] ) => root.setProperty( '--rf-er-c-' + id, c ) );
	document.body.style.setProperty( '--rf-er-dev', 'var(--rf-er-c-' + current() + ')' );
	document.body.dataset.rfErDevice = current();
}
