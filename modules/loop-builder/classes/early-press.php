<?php
namespace Refraction\Modules\LoopBuilder\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A list's filter, page numbers and Load more are links, so that they work without a script. On a page that is still
 * loading a press would therefore open the whole page again, at its top. These few lines, printed with the page's first
 * list, keep the last press of each list (the list shows that it works) until frontend.js is there to answer it. When the
 * page has loaded and no script came, the press is made after all and the link is followed (0.228.3).
 */
class Early_Press {

	const SCRIPT = <<<'JS'
( function( w, d ) {
	if ( w.rfLoopEarly ) {
		return;
	}
	var kept = new Map();
	var keep = function( e ) {
		if ( e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey ) {
			return;
		}
		var c = e.target.closest( '.refraction-loop[data-token] :is(.rf-blog-chip, .refraction-loop-more, .refraction-pagination a[data-page]), .refraction-taxonomy-filter__item' );
		if ( ! c ) {
			return;
		}
		e.preventDefault();
		e.stopImmediatePropagation();
		var box = c.closest( '.refraction-loop, .refraction-taxonomy-filter' );
		box.classList.add( 'is-loading' );
		kept.set( box, e.target.closest( 'a, button' ) || c );
	};
	var answer = function() {
		d.removeEventListener( 'click', keep, true );
		kept.forEach( function( c, box ) {
			box.classList.remove( 'is-loading' );
			c.click();
		} );
		kept.clear();
	};
	w.rfLoopEarly = { answer: answer };
	d.addEventListener( 'click', keep, true );
	w.addEventListener( 'load', function() {
		setTimeout( answer, 1500 );
	} );
} )( window, document );
JS;

	private static $printed = false;

	public static function print_once(): void {
		if ( self::$printed ) {
			return;
		}

		self::$printed = true;
		wp_print_inline_script_tag( self::SCRIPT );
	}
}
