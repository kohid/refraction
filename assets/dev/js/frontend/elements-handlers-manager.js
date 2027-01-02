import globalHandler from './handlers/global';
import containerHandlers from './handlers/container/container';
import sectionHandlers from './handlers/section/section';
import columnHandlers from './handlers/column';

/* global refractionFrontendConfig */

module.exports = function( $ ) {
	const handlersInstances = {};

	this.elementsHandlers = {
		'accordion.default': () => import( /* webpackChunkName: 'accordion' */ './handlers/accordion' ),
		'alert.default': () => import( /* webpackChunkName: 'alert' */ './handlers/alert' ),
		'counter.default': () => import( /* webpackChunkName: 'counter' */ './handlers/counter' ),
		'icon-box.default': () => import( /* webpackChunkName: 'icon-box' */ './handlers/icon-box' ),
		// Icon and Icon List share Icon Box's Icon Animation, and its handler for "Once, when it comes into view".
		'icon.default': () => import( /* webpackChunkName: 'icon-box' */ './handlers/icon-box' ),
		'icon-list.default': () => import( /* webpackChunkName: 'icon-box' */ './handlers/icon-box' ),
		'content-text.default': () => import( /* webpackChunkName: 'icon-box' */ './handlers/icon-box' ),
		'progress.default': () => import( /* webpackChunkName: 'progress' */ './handlers/progress' ),
		'tabs.default': () => import( /* webpackChunkName: 'tabs' */ './handlers/tabs' ),
		'toggle.default': () => import( /* webpackChunkName: 'toggle' */ './handlers/toggle' ),
		'video.default': () => import( /* webpackChunkName: 'video' */ './handlers/video' ),
		'image-carousel.default': () => import( /* webpackChunkName: 'image-carousel' */ './handlers/image-carousel' ),
		'text-editor.default': () => import( /* webpackChunkName: 'text-editor' */ './handlers/text-editor' ),
		'wp-widget-media_audio.default': () => import( /* webpackChunkName: 'wp-audio' */ './handlers/wp-audio' ),
		container: containerHandlers,
		section: sectionHandlers,
		column: columnHandlers,
	};

	if ( refractionFrontendConfig.experimentalFeatures.container ) {
		this.elementsHandlers[ 'nested-tabs.default' ] = () => import( /* webpackChunkName: 'nested-tabs' */ 'refraction/modules/nested-tabs/assets/js/frontend/handlers/nested-tabs' );
		this.elementsHandlers[ 'nested-accordion.default' ] = () => import( /* webpackChunkName: 'nested-accordion' */ 'refraction/modules/nested-accordion/assets/js/frontend/handlers/nested-accordion' );
	}

	if ( refractionFrontendConfig.experimentalFeatures.container ) {
		this.elementsHandlers[ 'contact-buttons.default' ] = () => import( /* webpackChunkName: 'contact-buttons' */ 'refraction/modules/floating-buttons/assets/js/floating-buttons/frontend/handlers/contact-buttons' );
		this.elementsHandlers[ 'floating-bars-var-1.default' ] = () => import( /* webpackChunkName: 'floating-bars' */ 'refraction/modules/floating-buttons/assets/js/floating-bars/frontend/handlers/floating-bars' );
	}

	// Nested widgets (Off-Canvas, Mega Menu, Nested Carousel).
	this.elementsHandlers[ 'refraction-off-canvas.default' ] = () => import( /* webpackChunkName: 'off-canvas' */ 'refraction/modules/off-canvas/assets/js/frontend/handlers/off-canvas' );
	this.elementsHandlers[ 'refraction-mega-menu.default' ] = () => import( /* webpackChunkName: 'mega-menu' */ 'refraction/modules/mega-menu/assets/js/frontend/handlers/mega-menu' );
	this.elementsHandlers[ 'refraction-nested-carousel.default' ] = () => import( /* webpackChunkName: 'nested-carousel' */ 'refraction/modules/nested-carousel/assets/js/frontend/handlers/nested-carousel' );
	this.elementsHandlers[ 'refraction-flip-book.default' ] = () => import( /* webpackChunkName: 'flip-book' */ 'refraction/modules/flip-book/assets/js/frontend/handlers/flip-book' );
	this.elementsHandlers[ 'refraction-timed-slides.default' ] = () => import( /* webpackChunkName: 'timed-slides' */ 'refraction/modules/timed-slides/assets/js/frontend/handlers/timed-slides' );
	this.elementsHandlers[ 'refraction-focus-stack.default' ] = () => import( /* webpackChunkName: 'focus-stack' */ 'refraction/modules/focus-stack/assets/js/frontend/handlers/focus-stack' );
	this.elementsHandlers[ 'refraction-showcase-wheel.default' ] = () => import( /* webpackChunkName: 'showcase-wheel' */ 'refraction/modules/showcase-wheel/assets/js/frontend/handlers/showcase-wheel' );
	this.elementsHandlers[ 'refraction-pin-board.default' ] = () => import( /* webpackChunkName: 'pin-board' */ 'refraction/modules/pin-board/assets/js/frontend/handlers/pin-board' );
	this.elementsHandlers[ 'refraction-before-after.default' ] = () => import( /* webpackChunkName: 'before-after' */ 'refraction/modules/before-after/assets/js/frontend/handlers/before-after' );
	this.elementsHandlers[ 'refraction-image-stack.default' ] = () => import( /* webpackChunkName: 'image-stack' */ 'refraction/modules/image-stack/assets/js/frontend/handlers/image-stack' );
	// User Profile widgets (0.204.0): one handler for all of them, they follow each other's changes.
	[ 'header', 'details', 'completion', 'menu', 'security', 'card' ].forEach( ( name ) => {
		this.elementsHandlers[ 'refraction-profile-' + name + '.default' ] = () => import( /* webpackChunkName: 'user-profile' */ 'refraction/modules/user-profile/assets/js/frontend/handlers/user-profile' );
	} );
	// User Details widgets (0.204.0): one for each piece of information, changed together or one by one.
	[ 'photo', 'cover', 'name', 'first-name', 'last-name', 'username', 'email', 'phone', 'address', 'city', 'state', 'zip', 'website', 'about', 'birthday', 'company', 'job-title', 'since', 'role', 'number', 'stat', 'field', 'edit' ].forEach( ( name ) => {
		this.elementsHandlers[ 'refraction-user-' + name + '.default' ] = () => import( /* webpackChunkName: 'user-details' */ 'refraction/modules/user-profile/assets/js/frontend/handlers/user-details' );
	} );
	// Login And Registration (0.204.0).
	this.elementsHandlers[ 'refraction-login-register.default' ] = () => import( /* webpackChunkName: 'login-register' */ 'refraction/modules/login-register/assets/js/frontend/handlers/login-register' );
	// Tabbed Menu (0.210.0).
	this.elementsHandlers[ 'theme-search-form.default' ] = () => import( /* webpackChunkName: 'theme-search-form' */ 'refraction/modules/theme-builder/assets/js/frontend/search-form' );
	this.elementsHandlers[ 'refraction-tabbed-menu.default' ] = () => import( /* webpackChunkName: 'tabbed-menu' */ 'refraction/modules/tabbed-menu/assets/js/frontend/handlers/tabbed-menu' );
	// Blog Posts and Blog Archive: how the posts arrive, and the picture that follows the pointer.
	[ 'blog-posts', 'blog-archive' ].forEach( ( name ) => {
		this.elementsHandlers[ name + '.default' ] = () => import( /* webpackChunkName: 'blog' */ 'refraction/modules/loop-builder/assets/js/frontend/handlers/blog' );
	} );
	this.elementsHandlers[ 'refraction-text-effects.default' ] = () => import( /* webpackChunkName: 'text-effects' */ 'refraction/modules/text-effects/assets/js/frontend/handlers/text-effects' );
	this.elementsHandlers[ 'refraction-dual-button.default' ] = () => import( /* webpackChunkName: 'dual-button' */ 'refraction/modules/dual-button/assets/js/frontend/handlers/dual-button' );
	this.elementsHandlers[ 'refraction-accordion-panels.default' ] = () => import( /* webpackChunkName: 'accordion-panels' */ 'refraction/modules/accordion-panels/assets/js/frontend/handlers/accordion-panels' );
	this.elementsHandlers[ 'refraction-scroll-gallery.default' ] = () => import( /* webpackChunkName: 'scroll-gallery' */ 'refraction/modules/scroll-gallery/assets/js/frontend/handlers/scroll-gallery' );
	this.elementsHandlers[ 'refraction-scroll-container.default' ] = () => import( /* webpackChunkName: 'scroll-gallery' */ 'refraction/modules/scroll-gallery/assets/js/frontend/handlers/scroll-gallery' );
	this.elementsHandlers[ 'refraction-dynamic-tabs.default' ] = () => import( /* webpackChunkName: 'dynamic-tabs' */ 'refraction/modules/dynamic-tabs/assets/js/frontend/handlers/dynamic-tabs' );
	this.elementsHandlers[ 'refraction-animated-button.default' ] = () => import( /* webpackChunkName: 'animated-button' */ 'refraction/modules/animated-button/assets/js/frontend/handlers/animated-button' );
	this.elementsHandlers[ 'refraction-ring-diagram.default' ] = () => import( /* webpackChunkName: 'ring-diagram' */ 'refraction/modules/ring-diagram/assets/js/frontend/handlers/ring-diagram' );
	this.elementsHandlers[ 'refraction-connector.default' ] = () => import( /* webpackChunkName: 'connector' */ 'refraction/modules/connector/assets/js/frontend/handlers/connector' );
	this.elementsHandlers[ 'refraction-timeline.default' ] = () => import( /* webpackChunkName: 'timeline' */ 'refraction/modules/timeline/assets/js/frontend/handlers/timeline' );
	this.elementsHandlers[ 'refraction-dynamic-container.default' ] = () => import( /* webpackChunkName: 'dynamic-container' */ 'refraction/modules/dynamic-container/assets/js/frontend/handlers/dynamic-container' );
	this.elementsHandlers[ 'refraction-floating-container.default' ] = () => import( /* webpackChunkName: 'floating-container' */ 'refraction/modules/floating-container/assets/js/frontend/handlers/floating-container' );
	// Device Showcase (0.187.0): its floating cards are Floating Container's items.
	this.elementsHandlers[ 'refraction-device-showcase.default' ] = () => import( /* webpackChunkName: 'device-showcase' */ 'refraction/modules/floating-container/assets/js/frontend/handlers/device-showcase' );
	this.elementsHandlers[ 'refraction-sidebar-panel.default' ] = () => import( /* webpackChunkName: 'sidebar-panel' */ 'refraction/modules/records-dashboard/assets/js/frontend/handlers/sidebar-panel' );
	this.elementsHandlers[ 'refraction-records-table.default' ] = () => import( /* webpackChunkName: 'records-table' */ 'refraction/modules/records-dashboard/assets/js/frontend/handlers/records-table' );
	this.elementsHandlers[ 'refraction-record-details.default' ] = () => import( /* webpackChunkName: 'record-details' */ 'refraction/modules/records-dashboard/assets/js/frontend/handlers/record-details' );
	// The Record field widgets (0.168.0) share one handler.
	[ 'text', 'address', 'textarea', 'name', 'number', 'currency', 'email', 'phone', 'url', 'country', 'date', 'time', 'datetime', 'select', 'radio', 'checkbox', 'choice-set', 'toggle', 'rating', 'file', 'signature', 'hidden', 'total', 'promo', 'account' ].forEach( ( type ) => {
		this.elementsHandlers[ `refraction-record-field-${ type }.default` ] = () => import( /* webpackChunkName: 'record-field' */ 'refraction/modules/records-dashboard/assets/js/frontend/handlers/record-field' );
	} );
	// Confirm Booking and Edit, and Record Status (0.171.0) change the record.
	[ 'actions', 'status' ].forEach( ( type ) => {
		this.elementsHandlers[ `refraction-record-${ type }.default` ] = () => import( /* webpackChunkName: 'record-actions' */ 'refraction/modules/records-dashboard/assets/js/frontend/handlers/record-actions' );
	} );
	// Reference Number, Total Amount and Itemization (0.171.0), Sub Total and Current Booking Status (0.172.0) are about
	// the whole record, with the same handler.
	[ 'reference', 'sub-total', 'total-amount', 'itemization', 'booking-status' ].forEach( ( type ) => {
		this.elementsHandlers[ `refraction-record-${ type }.default` ] = () => import( /* webpackChunkName: 'record-field' */ 'refraction/modules/records-dashboard/assets/js/frontend/handlers/record-field' );
	} );
	this.elementsHandlers[ 'refraction-event-calendar.default' ] = () => import( /* webpackChunkName: 'event-calendar' */ 'refraction/modules/events/assets/js/frontend/handlers/event-calendar' );
	this.elementsHandlers[ 'refraction-event-details.default' ] = () => import( /* webpackChunkName: 'event-booking' */ 'refraction/modules/events/assets/js/frontend/handlers/event-booking' );
	this.elementsHandlers[ 'refraction-event-button.default' ] = () => import( /* webpackChunkName: 'event-booking' */ 'refraction/modules/events/assets/js/frontend/handlers/event-booking' );
	this.elementsHandlers[ 'refraction-event-gallery.default' ] = () => import( /* webpackChunkName: 'event-gallery' */ 'refraction/modules/events/assets/js/frontend/handlers/event-gallery' );

	// Pro widgets (Advanced category).
	this.elementsHandlers[ 'refraction-nav-menu.default' ] = () => import( /* webpackChunkName: 'pro-nav-menu' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/nav-menu' );
	this.elementsHandlers[ 'refraction-slides.default' ] = () => import( /* webpackChunkName: 'pro-slides' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/slides' );
	this.elementsHandlers[ 'refraction-flip-box.default' ] = () => import( /* webpackChunkName: 'pro-flip-box' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/flip-box' );
	this.elementsHandlers[ 'refraction-animated-headline.default' ] = () => import( /* webpackChunkName: 'pro-animated-headline' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/animated-headline' );
	this.elementsHandlers[ 'refraction-countdown.default' ] = () => import( /* webpackChunkName: 'pro-countdown' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/countdown' );
	this.elementsHandlers[ 'refraction-share-buttons.default' ] = () => import( /* webpackChunkName: 'pro-share-buttons' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/share-buttons' );
	this.elementsHandlers[ 'refraction-progress-tracker.default' ] = () => import( /* webpackChunkName: 'pro-progress-tracker' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/progress-tracker' );
	this.elementsHandlers[ 'refraction-table-of-contents.default' ] = () => import( /* webpackChunkName: 'pro-table-of-contents' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/table-of-contents' );
	this.elementsHandlers[ 'refraction-media-carousel.default' ] = () => import( /* webpackChunkName: 'pro-carousel' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/pro-carousel' );
	this.elementsHandlers[ 'refraction-testimonial-carousel.default' ] = () => import( /* webpackChunkName: 'pro-carousel' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/pro-carousel' );
	this.elementsHandlers[ 'refraction-reviews.default' ] = () => import( /* webpackChunkName: 'pro-carousel' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/pro-carousel' );
	this.elementsHandlers[ 'refraction-hotspot.default' ] = () => import( /* webpackChunkName: 'pro-hotspot' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/hotspot' );
	this.elementsHandlers[ 'google_maps.default' ] = () => import( /* webpackChunkName: 'map-markers' */ 'refraction/modules/map-markers/assets/js/frontend/map-markers' );
	this.elementsHandlers[ 'refraction-code-highlight.default' ] = () => import( /* webpackChunkName: 'pro-code-highlight' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/code-highlight' );
	this.elementsHandlers[ 'refraction-lottie.default' ] = () => import( /* webpackChunkName: 'pro-lottie' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/lottie' );
	this.elementsHandlers[ 'refraction-video-playlist.default' ] = () => import( /* webpackChunkName: 'pro-video-playlist' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/video-playlist' );
	this.elementsHandlers[ 'refraction-gallery.default' ] = () => import( /* webpackChunkName: 'pro-gallery' */ 'refraction/modules/pro-widgets/assets/js/frontend/handlers/gallery' );

	const addGlobalHandlers = () => refractionFrontend.hooks.addAction( 'frontend/element_ready/global', globalHandler );

	const addElementsHandlers = () => {
		$.each( this.elementsHandlers, ( elementName, Handlers ) => {
			const elementData = elementName.split( '.' );

			elementName = elementData[ 0 ];

			const skin = elementData[ 1 ] || null;

			this.attachHandler( elementName, Handlers, skin );
		} );
	};

	// A widget's script comes after the page. A press made before it is there is kept, and made again once it is.
	const waiting = new Map();

	const keepPress = ( event ) => {
		const control = event.target.closest?.( 'button, [role="button"], [role="tab"]' );
		const wait = control && waiting.get( control.closest( '.refraction-widget' ) );

		// Links and the buttons that send a form work without the script.
		if ( ! wait || control.matches( 'a[href]:not([href="#"])' ) || ( control.form && 'submit' === control.type ) ) {
			return;
		}

		wait.press = { control, event };
	};

	const startWaiting = ( widget ) => {
		if ( refractionFrontend.isEditMode() || ! widget?.matches( '.refraction-widget' ) ) {
			return () => {};
		}

		const wait = waiting.get( widget ) || { scripts: 0, press: null };

		wait.scripts++;
		waiting.set( widget, wait );

		return () => {
			if ( --wait.scripts ) {
				return;
			}

			waiting.delete( widget );

			// A press that somebody else answered meanwhile is not made twice.
			if ( wait.press?.control.isConnected && ! wait.press.event.defaultPrevented ) {
				wait.press.control.click();
			}
		};
	};

	const isClassHandler = ( Handler ) => Handler.prototype?.getUniqueHandlerID;

	const addHandlerWithHook = ( elementBaseName, Handler, skin = 'default' ) => {
		skin = skin ? '.' + skin : '';

		const elementName = elementBaseName + skin;

		refractionFrontend.hooks.addAction( `frontend/element_ready/${ elementName }`, ( $element ) => {
			if ( isClassHandler( Handler ) ) {
				this.addHandler( Handler, { $element, elementName }, true );
			} else {
				const handlerValue = Handler();

				if ( ! handlerValue ) {
					return;
				}

				if ( handlerValue instanceof Promise ) {
					const ready = startWaiting( $element[ 0 ] );

					handlerValue.then( ( { default: dynamicHandler } ) => {
						this.addHandler( dynamicHandler, { $element, elementName }, true );
					} ).finally( ready );
				} else {
					this.addHandler( handlerValue, { $element, elementName }, true );
				}
			}
		} );
	};

	this.addHandler = function( HandlerClass, options ) {
		const elementID = options.$element.data( 'model-cid' );

		let handlerID;

		// If element is in edit mode
		if ( elementID ) {
			handlerID = HandlerClass.prototype.getConstructorID();

			if ( ! handlersInstances[ elementID ] ) {
				handlersInstances[ elementID ] = {};
			}

			const oldHandler = handlersInstances[ elementID ][ handlerID ];

			if ( oldHandler ) {
				oldHandler.onDestroy();
			}
		}

		const newHandler = new HandlerClass( options );

		refractionFrontend.hooks.doAction( `frontend/element_handler_ready/${ options.elementName }`, options.$element, $ );

		if ( elementID ) {
			handlersInstances[ elementID ][ handlerID ] = newHandler;
		}
	};

	this.attachHandler = ( elementName, Handlers, skin ) => {
		if ( ! Array.isArray( Handlers ) ) {
			Handlers = [ Handlers ];
		}

		Handlers.forEach( ( Handler ) => addHandlerWithHook( elementName, Handler, skin ) );
	};

	this.getHandler = function( handlerName ) {
		const elementHandler = this.elementsHandlers[ handlerName ];

		if ( isClassHandler( elementHandler ) ) {
			return elementHandler;
		}

		return new Promise( ( res ) => {
			elementHandler().then( ( { default: dynamicHandler } ) => {
				res( dynamicHandler );
			} );
		} );
	};

	/**
	 * @param {string} handlerName
	 * @deprecated since 3.1.0, use `refractionFrontend.elementsHandler.getHandler` instead.
	 */
	this.getHandlers = function( handlerName ) {
		refractionDevTools.deprecation.deprecated( 'getHandlers', '3.1.0', 'refractionFrontend.elementsHandler.getHandler' );

		if ( handlerName ) {
			return this.getHandler( handlerName );
		}

		return this.elementsHandlers;
	};

	this.runReadyTrigger = function( scope ) {
		const isDelayChildHandlers = !! scope.closest( '[data-delay-child-handlers="true"]' ) && 0 !== scope.closest( '[data-delay-child-handlers="true"]' ).length;

		if ( refractionFrontend.config.is_static || isDelayChildHandlers ) {
			return;
		}

		// Initializing the `$scope` as frontend jQuery instance
		const $scope = jQuery( scope ),
			elementType = $scope.attr( 'data-element_type' );

		if ( ! elementType ) {
			return;
		}

		refractionFrontend.hooks.doAction( 'frontend/element_ready/global', $scope, $ );

		refractionFrontend.hooks.doAction( `frontend/element_ready/${ elementType }`, $scope, $ );

		if ( 'widget' === elementType ) {
			const widgetType = $scope.attr( 'data-widget_type' );
			refractionFrontend.hooks.doAction( `frontend/element_ready/${ widgetType }`, $scope, $ );
		}
	};

	this.init = () => {
		document.addEventListener( 'click', keepPress );

		addGlobalHandlers();

		addElementsHandlers();
	};
};
