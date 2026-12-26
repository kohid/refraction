<?php
namespace Refraction\Modules\ThemeBuilder\Classes;

use Refraction\Controls_Manager;
use Refraction\Element_Base;
use Refraction\Modules\ThemeBuilder\Documents\Header;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Style > On Scroll and On Scroll Look of a container, offered in the Header builder only: when it shows, what it does while the page
 * scrolls (its own offset, leaving and coming back; empty follows Header Settings > On Scroll), and its look at the top
 * of the page and when scrolled. The state comes from the header (assets/js/header/scroll.js) or, in a header that
 * scrolls away, from the container's own Sticky (motion-effects' sticky.js): the class `rf-rows-scrolled`.
 */
class Header_Rows {

	public function __construct() {
		add_action( 'refraction/element/container/section_background/after_section_end', [ $this, 'register_controls' ], 5 );
		add_action( 'refraction/frontend/before_render', [ $this, 'add_behavior' ] );
	}

	public function register_controls( Element_Base $element ): void {
		$element->start_controls_section( 'section_rf_onscroll_behavior', [
			'label' => esc_html__( 'On Scroll', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'only_in_documents' => [ Header::get_type() ],
		] );

		$this->add_behavior_controls( $element );

		$element->add_control( 'rf_onscroll_show', [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'separator' => 'before',
			'default' => '',
			'options' => [
				'' => esc_html__( 'Always', 'refraction' ),
				'top' => esc_html__( 'Only at the top', 'refraction' ),
				'scrolled' => esc_html__( 'Only when scrolled', 'refraction' ),
			],
			'prefix_class' => 'rf-onscroll-',
			'description' => esc_html__( 'Here a container that does not show is faint, so you can still choose it.', 'refraction' ),
		] );

		$element->end_controls_section();

		$element->start_controls_section( 'section_rf_onscroll', [
			'label' => esc_html__( 'On Scroll Look', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
			'only_in_documents' => [ Header::get_type() ],
		] );

		$element->start_controls_tabs( 'rf_onscroll_tabs' );

		$element->start_controls_tab( 'rf_onscroll_tab_top', [ 'label' => esc_html__( 'At The Top', 'refraction' ) ] );
		$this->add_note( $element, 'top', esc_html__( 'What you leave empty stays as in the container\'s other settings.', 'refraction' ) );
		// Only inside a header, also when the container is copied to a page.
		Header_Look::add( $element, 'rf_onscroll_top', '{{WRAPPER}}:is([data-refraction-type="header"] *)', true );
		$element->end_controls_tab();

		$element->start_controls_tab( 'rf_onscroll_tab_scrolled', [ 'label' => esc_html__( 'When Scrolled', 'refraction' ) ] );
		$this->add_note( $element, 'scrolled', esc_html__( 'Needs a header that stays on the screen: Header Settings, Position, Fixed or Sticky. It changes after the Effects Offset, this container\'s own or the header\'s. What you leave empty stays as at the top.', 'refraction' ) );
		// One class more than Header Style's "Containers" settings, which are for all of them.
		Header_Look::add( $element, 'rf_onscroll_scrolled', '{{WRAPPER}}.e-con:is(.rf-rows-scrolled *, .rf-row-scrolled):where(:not(.rf-row-top))', true );
		$element->end_controls_tab();

		$element->end_controls_tabs();
		$element->end_controls_section();
	}

	/** The same settings, under the same name, as Header Settings > On Scroll, for this container alone. */
	private function add_behavior_controls( Element_Base $element ): void {
		$element->add_control( 'rf_onscroll_behavior_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'For this container only, in a header whose Position is Fixed or Sticky. What you leave empty follows Header Settings, On Scroll.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		$element->add_control( 'rf_onscroll_try', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'Try It Here', 'refraction' ),
			'text' => esc_html__( 'Start', 'refraction' ),
			'event' => 'refraction:header:try',
			'description' => esc_html__( 'Puts a sample page under the header, so you can scroll it as on the site.', 'refraction' ),
		] );

		$number = [
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 5000,
		];

		$element->add_control( 'rf_onscroll_at', [
			'label' => esc_html__( 'Effects Offset (px)', 'refraction' ),
			'description' => esc_html__( 'How far the page scrolls before this container takes its When Scrolled look.', 'refraction' ),
		] + $number );

		$element->add_control( 'rf_onscroll_until', [
			'label' => esc_html__( 'Back To The Top Style At (px)', 'refraction' ),
			'description' => esc_html__( 'Scrolling up, how close to the top it takes its At The Top look again. 0: only at the very top.', 'refraction' ),
		] + $number );

		$element->add_control( 'rf_onscroll_speed', [
			'label' => esc_html__( 'Animation Speed (ms)', 'refraction' ),
			'min' => 50,
			'max' => 3000,
			'step' => 50,
			'selectors' => [ '{{WRAPPER}}' => '--rf-header-speed: {{VALUE}}ms;' ],
		] + $number );

		$element->add_control( 'rf_onscroll_hide', [
			'label' => esc_html__( 'When Scrolling Down', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Stays in the header', 'refraction' ),
				'slide' => esc_html__( 'Slides up', 'refraction' ),
				'fade' => esc_html__( 'Fades out', 'refraction' ),
				'scale' => esc_html__( 'Shrinks away', 'refraction' ),
				'flip' => esc_html__( 'Folds away', 'refraction' ),
				'blur' => esc_html__( 'Blurs away', 'refraction' ),
			],
			'description' => esc_html__( 'The containers under it move up into its place.', 'refraction' ),
		] );

		$hides = [ 'condition' => [ 'rf_onscroll_hide!' => '' ] ];

		$element->add_control( 'rf_onscroll_hide_at', [
			'label' => esc_html__( 'Starts After (px)', 'refraction' ),
			'placeholder' => '0',
		] + $number + $hides );

		$element->add_control( 'rf_onscroll_back', [
			'label' => esc_html__( 'Comes Back', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'up',
			'options' => [
				'up' => esc_html__( 'When scrolling up', 'refraction' ),
				'top' => esc_html__( 'Only near the top', 'refraction' ),
			],
			'description' => esc_html__( 'It also comes back when someone reaches it with the keyboard.', 'refraction' ),
		] + $hides );
	}

	/** What scroll.js reads; it looks for it only inside a header. */
	public function add_behavior( Element_Base $element ): void {
		$own = 'container' === $element->get_name() ? Header_Scroll::row( $element->get_settings() ) : null;

		if ( $own ) {
			$element->add_render_attribute( '_wrapper', 'data-rf-row', wp_json_encode( $own ) );
		}
	}

	private function add_note( Element_Base $element, string $state, string $text ): void {
		$element->add_control( 'rf_onscroll_note_' . $state, [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => $text,
			'content_classes' => 'refraction-descriptor',
		] );
	}
}
