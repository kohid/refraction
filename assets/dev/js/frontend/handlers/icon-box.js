/**
 * Icon Box, Icon and Icon List: with Icon Animation's "Once, when it comes into view", the icons' animation starts
 * when the widget is first seen (the class is-visible, see partials/_icons-motion.scss). A widget that prints the core
 * Icon List as a part (Content Text, 0.192.1) carries the classes on each list: each list is watched on its own.
 */
export default class IconBox extends refractionModules.frontend.handlers.Base {
	onInit() {
		super.onInit();
		this.watchView();
	}

	watchView() {
		const element = this.$element[ 0 ];
		const on = 'refraction-icons-anim-on-view';

		this.observer?.disconnect();

		if ( ! element ) {
			return;
		}

		// Content Text may have both: its own picture's animation, and its lists'.
		const targets = [ ...( element.classList.contains( on ) ? [ element ] : [] ), ...element.querySelectorAll( '.' + on ) ];

		if ( ! targets.length ) {
			return;
		}

		targets.forEach( ( target ) => target.classList.remove( 'is-visible' ) );

		if ( ! ( 'IntersectionObserver' in window ) ) {
			targets.forEach( ( target ) => target.classList.add( 'is-visible' ) );

			return;
		}

		this.observer = new IntersectionObserver( ( entries ) => {
			entries.filter( ( entry ) => entry.isIntersecting ).forEach( ( entry ) => {
				entry.target.classList.add( 'is-visible' );
				this.observer.unobserve( entry.target );
			} );
		}, { threshold: 0.2 } );

		targets.forEach( ( target ) => this.observer.observe( target ) );
	}

	onElementChange( setting ) {
		// The editor changes the classes first: look again once it has.
		if ( /^icons_animation/.test( setting ) ) {
			setTimeout( () => this.watchView() );
		}
	}

	onDestroy() {
		super.onDestroy();
		this.observer?.disconnect();
	}
}
