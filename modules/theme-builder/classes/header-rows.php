<?php
namespace Refraction\Modules\ThemeBuilder\Classes;

use Refraction\Controls_Manager;
use Refraction\Element_Base;
use Refraction\Modules\ThemeBuilder\Documents\Header;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Style > Header On Scroll of a container, offered in the Header builder only: when it shows, and its look at the top
 * of the page and when scrolled. The state comes from the header (assets/js/header/scroll.js) or, in a header that
 * scrolls away, from the container's own Sticky (motion-effects' sticky.js): the class `rf-rows-scrolled`.
 */
class Header_Rows {

	public function __construct() {
		add_action( 'refraction/element/container/section_background/after_section_end', [ $this, 'register_controls' ], 5 );
	}

	public function register_controls( Element_Base $element ): void {
		$element->start_controls_section( 'section_rf_onscroll', [
			'label' => esc_html__( 'Header On Scroll', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'only_in_documents' => [ Header::get_type() ],
		] );

		$element->add_control( 'rf_onscroll_show', [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Always', 'refraction' ),
				'top' => esc_html__( 'Only at the top', 'refraction' ),
				'scrolled' => esc_html__( 'Only when scrolled', 'refraction' ),
			],
			'prefix_class' => 'rf-onscroll-',
			'description' => esc_html__( 'Here a container that does not show is faint, so you can still choose it.', 'refraction' ),
		] );

		$element->start_controls_tabs( 'rf_onscroll_tabs' );

		$element->start_controls_tab( 'rf_onscroll_tab_top', [ 'label' => esc_html__( 'At The Top', 'refraction' ) ] );
		$this->add_note( $element, 'top', esc_html__( 'What you leave empty stays as in the container\'s other settings.', 'refraction' ) );
		// Only inside a header, also when the container is copied to a page.
		Header_Look::add( $element, 'rf_onscroll_top', '{{WRAPPER}}:is([data-refraction-type="header"] *)', true );
		$element->end_controls_tab();

		$element->start_controls_tab( 'rf_onscroll_tab_scrolled', [ 'label' => esc_html__( 'When Scrolled', 'refraction' ) ] );
		$this->add_note( $element, 'scrolled', esc_html__( 'Needs a header that stays on the screen: Header Settings, Position, Fixed or Sticky. It changes after the Effects Offset set there. What you leave empty stays as at the top.', 'refraction' ) );
		// One class more than Header Style's "Containers" settings, which are for all of them.
		Header_Look::add( $element, 'rf_onscroll_scrolled', '.rf-rows-scrolled {{WRAPPER}}.e-con', true );
		$element->end_controls_tab();

		$element->end_controls_tabs();
		$element->end_controls_section();
	}

	private function add_note( Element_Base $element, string $state, string $text ): void {
		$element->add_control( 'rf_onscroll_note_' . $state, [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => $text,
			'content_classes' => 'refraction-descriptor',
		] );
	}
}
