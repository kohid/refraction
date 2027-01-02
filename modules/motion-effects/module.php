<?php
namespace Refraction\Modules\MotionEffects;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;
use Refraction\Element_Base;
use Refraction\Modules\MotionEffects\Classes\Pure_Grow_Settings;
use Refraction\Modules\MotionEffects\Classes\Pure_Motion_Settings;
use Refraction\Modules\MotionEffects\Classes\Pure_Page_Scroll_Settings;
use Refraction\Modules\MotionEffects\Classes\Pure_Reveal_Settings;
use Refraction\Modules\MotionEffects\Classes\Pure_Sticky_Settings;
use Refraction\Plugin;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Motion Effects (scrolling and mouse effects, with parallax presets), Reveal (whole element, text pieces and children,
 * once, every time or with the scroll) and Sticky, always on.
 *
 * Controls live in the Advanced tab of containers, sections, columns and widgets. The front end scripts are
 * registered here and enqueued only when an element on the page uses them (always in the editor preview).
 */
class Module extends BaseModule {

	public function get_name() {
		return 'motion-effects';
	}

	public function __construct() {
		parent::__construct();

		foreach ( [ 'common', 'container', 'section', 'column' ] as $stack ) {
			// The Reveal effects open the element's one Reveal animation section (Style tab, 0.152.0); the scroll,
			// mouse and sticky effects follow it as sections of their own on the Advanced tab.
			add_action( "refraction/element/{$stack}/section_effects/after_section_start", [ $this, 'register_reveal_controls' ] );
			add_action( "refraction/element/{$stack}/section_effects/after_section_end", [ $this, 'register_controls' ] );
		}

		add_action( 'refraction/frontend/after_register_scripts', [ $this, 'register_assets' ] );
		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_assets' ] );
		add_action( 'refraction/preview/enqueue_scripts', [ $this, 'enqueue_for_preview' ] );
		add_action( 'refraction/frontend/before_render', [ $this, 'maybe_enqueue' ] );
		add_action( 'refraction/element/after_add_attributes', [ $this, 'add_attributes' ] );
		add_action( 'refraction/frontend/container/before_render', [ $this, 'open_grow_track' ] );
		add_action( 'refraction/frontend/container/after_render', [ $this, 'close_grow_track' ] );
		add_action( 'refraction/documents/register_controls', [ $this, 'register_page_scroll_controls' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'enqueue_page_scroll' ], 30 );
	}

	// ------------------------------------------------------------ page scrolling

	/** Page Settings > Scrolling, on pages, posts and landing pages. */
	public function register_page_scroll_controls( $document ) {
		if ( ! in_array( $document->get_name(), [ 'wp-page', 'wp-post', 'landing-page' ], true ) ) {
			return;
		}

		$document->start_controls_section( 'section_rf_page_scroll', [
			'label' => esc_html__( 'Scrolling', 'refraction' ),
			'tab' => Controls_Manager::TAB_SETTINGS,
		] );

		$has_dots = [
			'relation' => 'or',
			'terms' => [
				[ 'relation' => 'and', 'terms' => [ [ 'name' => 'rf_page_scroll', 'value' => 'sections' ], [ 'name' => 'rf_page_scroll_dots', 'value' => 'yes' ] ] ],
				[ 'relation' => 'and', 'terms' => [ [ 'name' => 'rf_page_scroll', 'value' => 'snap' ], [ 'name' => 'rf_page_scroll_snap_dots', 'value' => 'yes' ] ] ],
			],
		];

		$document->add_control( 'rf_page_scroll', [
			'label' => esc_html__( 'Scrolling', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'label_block' => true,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Normal', 'refraction' ),
				'smooth' => esc_html__( 'Smooth: the wheel glides', 'refraction' ),
				'sections' => esc_html__( 'One section per scroll', 'refraction' ),
				'snap' => esc_html__( 'Snap to sections', 'refraction' ),
			],
			'description' => esc_html__( 'Sections are the page\'s main containers. One taller than the screen scrolls through first. Off for visitors who ask for reduced motion.', 'refraction' ),
		] );

		$document->add_control( 'rf_page_scroll_try', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'Try It Here', 'refraction' ),
			'text' => esc_html__( 'Start', 'refraction' ),
			'event' => 'refraction:pageScroll:try',
			'description' => esc_html__( 'Scroll the page in the editor as on the site, with the containers\' Scrolling Effects.', 'refraction' ),
		] );

		$document->add_control( 'rf_page_scroll_speed', [
			'label' => esc_html__( 'Time to the next section (ms)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 300,
			'max' => 2500,
			'placeholder' => '900',
			'condition' => [ 'rf_page_scroll' => 'sections' ],
		] );

		$document->add_control( 'rf_page_scroll_easing', [
			'label' => esc_html__( 'Movement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'inout',
			'options' => [ 'inout' => esc_html__( 'Smooth start and end', 'refraction' ), 'out' => esc_html__( 'Slows down at the end', 'refraction' ), 'linear' => esc_html__( 'Even', 'refraction' ) ],
			'condition' => [ 'rf_page_scroll' => 'sections' ],
		] );

		$document->add_control( 'rf_page_scroll_smoothness', [
			'label' => esc_html__( 'Smoothness', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 10 ] ],
			'default' => [ 'size' => 5 ],
			'condition' => [ 'rf_page_scroll' => 'smooth' ],
		] );

		$document->add_control( 'rf_page_scroll_reach', [
			'label' => esc_html__( 'How far one turn goes (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 50, 'max' => 250, 'step' => 10 ] ],
			'default' => [ 'size' => 100 ],
			'condition' => [ 'rf_page_scroll' => 'smooth' ],
		] );

		$document->add_control( 'rf_page_scroll_glide', [
			'label' => esc_html__( 'Links and keys glide too', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'Links to a place on this page, and the arrow, Page Up, Page Down, Home and End keys.', 'refraction' ),
			'condition' => [ 'rf_page_scroll' => [ 'smooth', 'sections' ] ],
		] );

		$document->add_control( 'rf_page_scroll_snap', [
			'label' => esc_html__( 'Snap', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'proximity',
			'options' => [ 'proximity' => esc_html__( 'When near a section', 'refraction' ), 'mandatory' => esc_html__( 'Always to a section', 'refraction' ) ],
			'condition' => [ 'rf_page_scroll' => 'snap' ],
		] );

		$document->add_control( 'rf_page_scroll_offset', [
			'label' => esc_html__( 'Space for a fixed header (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 400,
			'placeholder' => '0',
			'condition' => [ 'rf_page_scroll!' => '' ],
		] );

		$document->add_control( 'rf_page_scroll_touch', [
			'label' => esc_html__( 'Also on phones and tablets', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Touch screens snap to the sections in "One section per scroll" and keep their own scrolling in "Smooth".', 'refraction' ),
			'condition' => [ 'rf_page_scroll!' => '' ],
		] );

		foreach ( [ 'sections' => [ 'rf_page_scroll_dots', 'yes' ], 'snap' => [ 'rf_page_scroll_snap_dots', '' ] ] as $mode => $dots ) {
			$document->add_control( $dots[0], [
				'label' => esc_html__( 'Section dots', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => $dots[1],
				'description' => esc_html__( 'At the side of the screen, one per section, to jump to it.', 'refraction' ),
				'separator' => 'before',
				'condition' => [ 'rf_page_scroll' => $mode ],
			] );
		}

		$document->add_control( 'rf_page_scroll_dots_look', [
			'label' => esc_html__( 'Dots look', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'dots',
			'options' => [ 'dots' => esc_html__( 'Dots', 'refraction' ), 'lines' => esc_html__( 'Lines', 'refraction' ), 'numbers' => esc_html__( 'Numbers', 'refraction' ), 'names' => esc_html__( 'Dots with names', 'refraction' ) ],
			'description' => esc_html__( 'A section\'s name is its first heading.', 'refraction' ),
			'conditions' => $has_dots,
		] );

		$document->add_control( 'rf_page_scroll_dots_side', [
			'label' => esc_html__( 'Dots side', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'right',
			'options' => [ 'right' => esc_html__( 'Right', 'refraction' ), 'left' => esc_html__( 'Left', 'refraction' ) ],
			'conditions' => $has_dots,
		] );

		foreach ( [
			'color' => [ esc_html__( 'Dots color', 'refraction' ), '--rf-dots' ],
			'active' => [ esc_html__( 'Current dot color', 'refraction' ), '--rf-dots-active' ],
			'bg' => [ esc_html__( 'Dots background', 'refraction' ), '--rf-dots-bg' ],
		] as $key => $color ) {
			$document->add_control( 'rf_page_scroll_dots_' . $key, [
				'label' => $color[0],
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => $color[1] . ': {{VALUE}};' ],
				'conditions' => $has_dots,
			] );
		}

		$document->add_control( 'rf_page_scroll_line', [
			'label' => esc_html__( 'Progress line', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [ '' => esc_html__( 'None', 'refraction' ), 'top' => esc_html__( 'At the top', 'refraction' ), 'bottom' => esc_html__( 'At the bottom', 'refraction' ) ],
			'description' => esc_html__( 'Fills as the page is read. Works with every kind of scrolling, on phones too.', 'refraction' ),
			'separator' => 'before',
		] );

		$document->add_control( 'rf_page_scroll_line_size', [
			'label' => esc_html__( 'Line thickness (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 1, 'max' => 16 ] ],
			'default' => [ 'size' => 4 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-line-size: {{SIZE}}px;' ],
			'condition' => [ 'rf_page_scroll_line!' => '' ],
		] );

		foreach ( [
			'color' => [ esc_html__( 'Line color', 'refraction' ), '--rf-line' ],
			'bg' => [ esc_html__( 'Line background', 'refraction' ), '--rf-line-bg' ],
		] as $key => $color ) {
			$document->add_control( 'rf_page_scroll_line_' . $key, [
				'label' => $color[0],
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}}' => $color[1] . ': {{VALUE}};' ],
				'condition' => [ 'rf_page_scroll_line!' => '' ],
			] );
		}

		$document->end_controls_section();
	}

	/** Words of the section dots, for screen readers and for sections without a heading. */
	private static function page_scroll_labels(): array {
		return [
			'sections' => esc_html__( 'Sections', 'refraction' ),
			/* translators: %s: Section number. */
			'section' => esc_html__( 'Section %s', 'refraction' ),
		];
	}

	/** The page's scrolling: the script and its config, on the site only (never in the editor or its preview). */
	public function enqueue_page_scroll() {
		if ( ! is_singular() || ( Plugin::$instance->preview && Plugin::$instance->preview->is_preview_mode() ) ) {
			return;
		}

		$document = Plugin::$instance->documents->get( get_queried_object_id() );

		if ( ! $document || ! $document->is_built_with_refraction() ) {
			return;
		}

		$settings = (array) $document->get_settings();
		// Pages side by side (modules/interactions) replaces the page's vertical scrolling.
		$config = in_array( $settings['rf_hp'] ?? '', [ 'slide', 'book' ], true ) ? [] : Pure_Page_Scroll_Settings::normalize( $settings );

		if ( ! $config ) {
			return;
		}

		$config['id'] = (int) $document->get_main_id();
		$config['labels'] = self::page_scroll_labels();

		if ( ! wp_script_is( 'refraction-page-scroll', 'registered' ) ) {
			$this->register_assets();
		}

		wp_enqueue_style( 'refraction-motion-effects' );
		wp_enqueue_script( 'refraction-page-scroll' );
		wp_add_inline_script( 'refraction-page-scroll', 'window.refractionPageScroll = ' . wp_json_encode( $config ) . ';', 'before' );
	}

	/** Device keys that exist on this site, desktop first. */
	public static function device_options(): array {
		$options = [ 'desktop' => esc_html__( 'Desktop', 'refraction' ) ];

		foreach ( Plugin::$instance->breakpoints->get_active_breakpoints() as $key => $breakpoint ) {
			$options[ $key ] = $breakpoint->get_label();
		}

		return $options;
	}

	public function register_controls( Element_Base $element ) {
		$this->register_scrolling_controls( $element );
		$this->register_mouse_controls( $element );
		$this->register_sticky_controls( $element );
	}


	/**
	 * Page-assets declaration: Refraction saves which scripts a document needs and re-enables them even when the
	 * rendered HTML comes from the element cache (where our render hooks do not run).
	 */
	private function asset_conditions( string $kind, bool $is_container = false ): array {
		if ( 'sticky' === $kind ) {
			return [ 'terms' => [ [ 'name' => 'rf_sticky', 'operator' => 'in', 'value' => [ 'top', 'bottom' ] ] ] ];
		}

		if ( 'grow' === $kind ) {
			return [ 'terms' => [ [ 'name' => 'rf_grow', 'operator' => 'in', 'value' => Pure_Grow_Settings::MODES ] ] ];
		}

		if ( 'reveal' === $kind ) {
			return [
				'relation' => 'or',
				'terms' => [
					[ 'name' => 'rf_reveal', 'operator' => 'in', 'value' => Pure_Reveal_Settings::EFFECTS ],
					// Only the control this kind of element has: text for widgets, children for containers.
					$is_container
						? [ 'name' => 'rf_reveal_children', 'operator' => 'in', 'value' => Pure_Reveal_Settings::EFFECTS ]
						: [ 'name' => 'rf_reveal_text', 'operator' => 'in', 'value' => Pure_Reveal_Settings::TEXT_SPLITS ],
				],
			];
		}

		$terms = [ [ 'name' => 'rf_scroll_preset', 'operator' => 'in', 'value' => array_keys( Pure_Reveal_Settings::PRESETS ) ] ];

		foreach ( array_merge( array_map( static function ( $k ) {
			return "rf_scroll_{$k}";
		}, array_keys( Pure_Motion_Settings::SCROLL ) ), [ 'rf_mouse_track', 'rf_mouse_tilt' ] ) as $name ) {
			$terms[] = [ 'name' => $name, 'operator' => '===', 'value' => 'yes' ];
		}

		return [ 'relation' => 'or', 'terms' => $terms ];
	}

	// ----------------------------------------------------------------- reveal

	/** The Reveal effects in the groups the panel shows them in. */
	private function effect_groups(): array {
		return [
			esc_html__( 'Fade and move', 'refraction' ) => [
				'fade' => esc_html__( 'Fade', 'refraction' ),
				'fade-up' => esc_html__( 'Fade up', 'refraction' ),
				'fade-down' => esc_html__( 'Fade down', 'refraction' ),
				'fade-left' => esc_html__( 'Fade in from the right', 'refraction' ),
				'fade-right' => esc_html__( 'Fade in from the left', 'refraction' ),
				'blur-up' => esc_html__( 'Soft rise (up and out of blur)', 'refraction' ),
				'drop' => esc_html__( 'Drop in and settle', 'refraction' ),
				'skew-up' => esc_html__( 'Slanted rise', 'refraction' ),
				'rise' => esc_html__( 'Rise and turn', 'refraction' ),
			],
			esc_html__( 'Zoom and turn', 'refraction' ) => [
				'zoom-in' => esc_html__( 'Zoom in', 'refraction' ),
				'zoom-out' => esc_html__( 'Zoom out', 'refraction' ),
				'pop' => esc_html__( 'Pop (grows from small)', 'refraction' ),
				'spin' => esc_html__( 'Spin in', 'refraction' ),
				'blur' => esc_html__( 'Sharpen from blur', 'refraction' ),
			],
			esc_html__( '3D', 'refraction' ) => [
				'flip-up' => esc_html__( 'Flip up', 'refraction' ),
				'flip-left' => esc_html__( 'Flip from the side', 'refraction' ),
				'swing' => esc_html__( 'Swing down (hinged at the top)', 'refraction' ),
			],
			esc_html__( 'Uncover', 'refraction' ) => [
				'wipe-up' => esc_html__( 'Wipe up (uncovered from the bottom)', 'refraction' ),
				'wipe-down' => esc_html__( 'Wipe down (uncovered from the top)', 'refraction' ),
				'wipe-left' => esc_html__( 'Wipe from the right', 'refraction' ),
				'wipe-right' => esc_html__( 'Wipe from the left', 'refraction' ),
				'curtain' => esc_html__( 'Curtain (opens from the middle)', 'refraction' ),
				'split' => esc_html__( 'Split (opens top and bottom)', 'refraction' ),
				'iris' => esc_html__( 'Circle (grows from the centre)', 'refraction' ),
				'diagonal' => esc_html__( 'Diagonal wipe', 'refraction' ),
			],
			esc_html__( 'Light', 'refraction' ) => [
				'dim' => esc_html__( 'Light up from faint (best for text with the scroll)', 'refraction' ),
			],
		];
	}

	/** Flat list (what the setting may hold) with a first "none" choice. */
	private function effect_options( string $none ): array {
		$options = [ '' => $none ];

		foreach ( $this->effect_groups() as $group ) {
			$options += $group;
		}

		return $options;
	}

	/** The same choices as select groups, for the panel. */
	private function effect_select_groups( array $first ): array {
		$groups = $first;

		foreach ( $this->effect_groups() as $label => $options ) {
			$groups[] = [ 'label' => $label, 'options' => $options ];
		}

		return $groups;
	}

	/** Inside the Reveal animation section (`section_effects`), before the classic entrance. */
	public function register_reveal_controls( Element_Base $element ) {
		$is_container = in_array( $element->get_type(), [ 'container', 'section', 'column' ], true );

		$element->add_control( 'rf_reveal_heading', [
			'label' => esc_html__( 'Reveal', 'refraction' ),
			'type' => Controls_Manager::HEADING,
		] );

		$element->add_control( 'rf_reveal', [
			'label' => $is_container ? esc_html__( 'Whole container', 'refraction' ) : esc_html__( 'Whole element', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => $this->effect_options( esc_html__( 'None', 'refraction' ) ),
			'groups' => $this->effect_select_groups( [ '' => esc_html__( 'None', 'refraction' ) ] ),
			'frontend_available' => true,
		] );

		// The Entrance Animation (Motion Effects) and the whole-element reveal would both move the element: the
		// entrance wins and the reveal is skipped (reveal.js hasEntrance()). Say so instead of doing nothing silently.
		$entrance = $is_container ? 'animation' : '_animation';
		$element->add_control( 'rf_reveal_entrance_notice', [
			'type' => Controls_Manager::ALERT,
			'alert_type' => 'warning',
			'content' => esc_html__( 'This element also has a Classic entrance (below), so the Whole element reveal is skipped. Set Entrance Animation to None to use it. Text and inner elements still reveal.', 'refraction' ),
			'conditions' => [
				'relation' => 'and',
				'terms' => [
					[ 'name' => 'rf_reveal', 'operator' => '!==', 'value' => '' ],
					[ 'name' => $entrance, 'operator' => '!in', 'value' => [ '', 'none' ] ],
				],
			],
		] );

		if ( $is_container ) {
			$element->add_control( 'rf_reveal_children', [
				'label' => esc_html__( 'Its elements, one after another', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => $this->effect_options( esc_html__( 'None', 'refraction' ) ),
				'groups' => $this->effect_select_groups( [ '' => esc_html__( 'None', 'refraction' ) ] ),
				'description' => esc_html__( 'Cards, icons or columns inside this container come in one after another.', 'refraction' ),
				'frontend_available' => true,
			] );
		} else {
			$element->add_control( 'rf_reveal_text', [
				'label' => esc_html__( 'Text', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'None', 'refraction' ),
					'lines' => esc_html__( 'Line by line', 'refraction' ),
					'words' => esc_html__( 'Word by word', 'refraction' ),
					'chars' => esc_html__( 'Letter by letter', 'refraction' ),
				],
				'description' => esc_html__( 'For headings and text: each piece comes in on its own.', 'refraction' ),
				'frontend_available' => true,
			] );

			$element->add_control( 'rf_reveal_text_effect', [
				'label' => esc_html__( 'Text comes', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'mask',
				'options' => [ 'mask' => esc_html__( 'Up from behind a line', 'refraction' ) ] + array_slice( $this->effect_options( '' ), 1, null, true ),
				'groups' => $this->effect_select_groups( [ 'mask' => esc_html__( 'Up from behind a line', 'refraction' ) ] ),
				'frontend_available' => true,
				'condition' => [ 'rf_reveal_text!' => '' ],
			] );
		}

		$any = [
			'relation' => 'or',
			'terms' => [
				[ 'name' => 'rf_reveal', 'operator' => '!==', 'value' => '' ],
				[ 'name' => $is_container ? 'rf_reveal_children' : 'rf_reveal_text', 'operator' => '!==', 'value' => '' ],
			],
		];

		$element->add_control( 'rf_reveal_trigger', [
			'label' => esc_html__( 'Plays', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'once',
			'options' => [
				'once' => esc_html__( 'Once, when it comes into view', 'refraction' ),
				'always' => esc_html__( 'Every time it comes into view', 'refraction' ),
				'scroll' => esc_html__( 'With the scroll (back when scrolling up)', 'refraction' ),
			],
			'frontend_available' => true,
			'separator' => 'before',
			'conditions' => $any,
		] );

		$number = function ( string $key, string $label, int $min, int $max, int $placeholder, array $extra = [] ) use ( $element, $any ) {
			$element->add_control( $key, array_merge( [
				'label' => $label,
				'type' => Controls_Manager::NUMBER,
				'min' => $min,
				'max' => $max,
				'placeholder' => (string) $placeholder,
				'frontend_available' => true,
				'conditions' => $any,
			], $extra ) );
		};

		$timed = [ 'conditions' => [ 'relation' => 'and', 'terms' => [ $any, [ 'name' => 'rf_reveal_trigger', 'operator' => '!==', 'value' => 'scroll' ] ] ] ];
		$scrolled = [ 'conditions' => [ 'relation' => 'and', 'terms' => [ $any, [ 'name' => 'rf_reveal_trigger', 'operator' => '===', 'value' => 'scroll' ] ] ] ];

		$number( 'rf_reveal_duration', esc_html__( 'Duration (ms)', 'refraction' ), 100, 4000, 700, $timed );
		$number( 'rf_reveal_delay', esc_html__( 'Delay (ms)', 'refraction' ), 0, 4000, 0, $timed );
		$number( 'rf_reveal_stagger', esc_html__( 'Time between pieces (ms)', 'refraction' ), 0, 1000, 80 );
		$number( 'rf_reveal_distance', esc_html__( 'Distance (px)', 'refraction' ), 0, 300, 40 );
		$number( 'rf_reveal_offset', esc_html__( 'Starts when this far into the screen (%)', 'refraction' ), 0, 50, 10, $timed );
		$number( 'rf_reveal_start', esc_html__( 'Viewport start (%)', 'refraction' ), 0, 100, 0, $scrolled + [ 'description' => esc_html__( '0: when the element enters at the bottom of the screen. 100: when it leaves at the top.', 'refraction' ) ] );
		$number( 'rf_reveal_end', esc_html__( 'Viewport end (%)', 'refraction' ), 0, 100, 50, $scrolled );

		$element->add_control( 'rf_reveal_easing', [
			'label' => esc_html__( 'Movement', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'smooth',
			'options' => [
				'smooth' => esc_html__( 'Slows down at the end', 'refraction' ),
				'soft' => esc_html__( 'Gentle', 'refraction' ),
				'snappy' => esc_html__( 'Quick start', 'refraction' ),
				'back' => esc_html__( 'Settles with a small bounce', 'refraction' ),
				'linear' => esc_html__( 'Even', 'refraction' ),
			],
			'frontend_available' => true,
			'conditions' => $any,
		] );

		$element->add_control( 'rf_reveal_devices', [
			'label' => esc_html__( 'Play on', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => self::device_options(),
			'description' => esc_html__( 'Leave empty to play on every device.', 'refraction' ),
			'frontend_available' => true,
			'conditions' => $any,
		] );

		if ( 'container' === $element->get_type() ) {
			$this->register_grow_controls( $element );
		}
	}

	// ----------------------------------------------------- grows with the scroll

	/** Containers only. Nothing here draws the container again: grow-editor.js shows each setting at once. */
	private function register_grow_controls( Element_Base $element ) {
		$quiet = [ 'render_type' => 'none' ];
		$on = [ 'condition' => [ 'rf_grow!' => '' ] ];
		$fill = [ 'condition' => [ 'rf_grow' => 'fill' ] ];

		$element->add_control( 'rf_grow_heading', [
			'label' => esc_html__( 'Grows with the scroll', 'refraction' ),
			'type' => Controls_Manager::HEADING,
			'separator' => 'before',
		] );

		$element->add_control( 'rf_grow', [
			'label' => esc_html__( 'How far it grows', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'label_block' => true,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'edges' => esc_html__( 'To the edges (widens as the page scrolls)', 'refraction' ),
				'fill' => esc_html__( 'Fills the screen (the page waits for it)', 'refraction' ),
			],
			'description' => esc_html__( 'The container starts as a smaller box with its background picture, video or color, and grows as the visitor scrolls.', 'refraction' ),
		] + $quiet );

		$element->add_control( 'rf_grow_bare_notice', [
			'type' => Controls_Manager::ALERT,
			'alert_type' => 'info',
			'content' => esc_html__( 'This container has no background, so what is inside it grows instead. For a picture or video with text on it, set it in Style > Background.', 'refraction' ),
			'condition' => [
				'rf_grow!' => '',
				'background_background' => '',
			],
		] );

		$element->add_control( 'rf_grow_door_notice', [
			'type' => Controls_Manager::ALERT,
			'alert_type' => 'warning',
			'content' => esc_html__( 'This container also has a Scrolling Effect (Layout). Both would hold the page, so only Fills the screen is used.', 'refraction' ),
			'condition' => [
				'rf_grow' => 'fill',
				'rf_door!' => '',
			],
		] );

		$element->add_control( 'rf_grow_reveal_notice', [
			'type' => Controls_Manager::ALERT,
			'alert_type' => 'warning',
			'content' => esc_html__( 'The Whole container reveal above is left out while the container grows with the scroll. Its elements can still come in one after another.', 'refraction' ),
			'condition' => [
				'rf_grow!' => '',
				'rf_reveal!' => '',
			],
		] );

		$element->add_control( 'rf_grow_play', [
			'type' => Controls_Manager::BUTTON,
			'label' => esc_html__( 'See it here', 'refraction' ),
			'text' => esc_html__( 'Play', 'refraction' ),
			'event' => 'refraction:grow:play',
		] + $on );

		$element->add_control( 'rf_grow_preview', [
			'label' => esc_html__( 'Show it here at', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 0, 'max' => 100 ] ],
			'default' => [ 'unit' => '%', 'size' => '' ],
			'description' => esc_html__( '0 is the start, 100 or empty is fully grown. Only for working here: visitors see it move with their scroll.', 'refraction' ),
		] + $quiet + $on );

		$size = function ( string $id, string $label, array $range, array $defaults, string $unit, array $selectors, array $extra ) use ( $element ) {
			$value = static function ( $number ) use ( $unit ) {
				return [ 'unit' => $unit, 'size' => $number ];
			};

			$element->add_responsive_control( $id, [
				'label' => $label,
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ $unit ],
				'range' => [ $unit => $range ],
				'default' => $value( $defaults[0] ),
				'tablet_default' => $value( $defaults[1] ),
				'mobile_default' => $value( $defaults[2] ),
				'selectors' => $selectors,
			] + $extra );
		};

		$size( 'rf_grow_width', esc_html__( 'Starting width', 'refraction' ), [ 'min' => 10, 'max' => 95 ], [ 60, 70, 80 ], '%', [ '{{WRAPPER}}' => '--rf-grow-w: {{SIZE}};' ], $on );
		$size( 'rf_grow_height', esc_html__( 'Starting height', 'refraction' ), [ 'min' => 10, 'max' => 95 ], [ 55, 50, 45 ], '%', [ '{{WRAPPER}}' => '--rf-grow-h: {{SIZE}};' ], $fill );

		$element->add_responsive_control( 'rf_grow_corners', [
			'label' => esc_html__( 'Starting corners', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px' ],
			'range' => [ 'px' => [ 'min' => 0, 'max' => 200 ] ],
			'default' => [ 'unit' => 'px', 'size' => 24 ],
			'selectors' => [ '{{WRAPPER}}' => '--rf-grow-r: {{SIZE}}px;' ],
		] + $on );

		$element->add_control( 'rf_grow_around', [
			'label' => esc_html__( 'Color around it', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Behind the starting box, from side to side. Give it the color of the next section, or leave empty to see the page.', 'refraction' ),
			'selectors' => [ '.rf-grow-track-{{ID}}' => 'background-color: {{VALUE}};' ],
		] + $on );

		$size( 'rf_grow_scroll', esc_html__( 'Scroll it takes (% of the screen)', 'refraction' ), [ 'min' => 30, 'max' => 100 ], [ 70, 70, 70 ], 'vh', [ '{{WRAPPER}}' => '--rf-grow-scroll: {{SIZE}};' ], [ 'condition' => [ 'rf_grow' => 'edges' ] ] );
		$size( 'rf_grow_length', esc_html__( 'Scroll it takes (% of the screen)', 'refraction' ), [ 'min' => 30, 'max' => 300 ], [ 100, 80, 80 ], 'vh', [ '.rf-grow-track-{{ID}}' => '--rf-grow-length: {{SIZE}};' ], $fill );
		$size( 'rf_grow_hold', esc_html__( 'Stays full for (% of the screen)', 'refraction' ), [ 'min' => 0, 'max' => 150 ], [ 30, 30, 30 ], 'vh', [ '.rf-grow-track-{{ID}}' => '--rf-grow-hold: {{SIZE}};' ], $fill );

		$element->add_control( 'rf_grow_look', [
			'label' => esc_html__( 'While it grows', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'label_block' => true,
			'default' => 'scale',
			'options' => [
				'scale' => esc_html__( 'Everything in it gets bigger', 'refraction' ),
				'window' => esc_html__( 'It stays still, more of it shows', 'refraction' ),
			],
		] + $quiet + $fill );

		$element->add_control( 'rf_grow_text', [
			'label' => esc_html__( 'What is on it', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'label_block' => true,
			'default' => 'end',
			'options' => [
				'end' => esc_html__( 'Appears when it is nearly full', 'refraction' ),
				'always' => esc_html__( 'Is there all the time', 'refraction' ),
				'start' => esc_html__( 'Is there at the start, then fades', 'refraction' ),
			],
			'condition' => [
				'rf_grow!' => '',
				'background_background!' => '',
			],
		] + $quiet );

		$element->add_control( 'rf_grow_devices', [
			'label' => esc_html__( 'Grows on', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => self::device_options(),
			'description' => esc_html__( 'Leave empty for every device. On the others it is full from the start.', 'refraction' ),
		] + $quiet + $on );
	}

	/**
	 * A box as wide as the screen around the container. "Fills the screen": taller than the container, which stays in it
	 * while the page scrolls through. "To the edges": only to carry the color around it.
	 */
	public function open_grow_track( $element ) {
		$settings = $element->get_settings();

		if ( ! Pure_Grow_Settings::has_track( $settings ) ) {
			return;
		}

		$classes = [ 'rf-grow-track', 'rf-grow-track--' . $settings['rf_grow'], 'rf-grow-track-' . $element->get_id() ];

		// A container hidden on a device leaves no empty room there.
		foreach ( array_keys( self::device_options() ) as $device ) {
			if ( ! empty( $settings[ 'hide_' . $device ] ) ) {
				$classes[] = 'refraction-hidden-' . $device;
			}
		}

		echo '<div class="' . esc_attr( implode( ' ', $classes ) ) . '">';
	}

	public function close_grow_track( $element ) {
		if ( Pure_Grow_Settings::has_track( $element->get_settings() ) ) {
			echo '</div>';
		}
	}

	// -------------------------------------------------------------- scrolling

	private function register_scrolling_controls( Element_Base $element ) {
		$is_container = in_array( $element->get_type(), [ 'container', 'section', 'column' ], true );

		$element->start_controls_section( 'section_rf_scroll', [
			'label' => esc_html__( 'Scrolling Effects', 'refraction' ),
			'tab' => Controls_Manager::TAB_ADVANCED,
		] );

		$element->add_control( 'rf_assets', [
			'type' => Controls_Manager::HIDDEN,
			'assets' => [
				'scripts' => [
					[ 'name' => 'refraction-motion-effects', 'conditions' => $this->asset_conditions( 'motion' ) ],
					[ 'name' => 'refraction-sticky', 'conditions' => $this->asset_conditions( 'sticky' ) ],
					[ 'name' => 'refraction-reveal', 'conditions' => $this->asset_conditions( 'reveal', $is_container ) ],
					[ 'name' => 'refraction-grow', 'conditions' => $this->asset_conditions( 'grow' ) ],
				],
				'styles' => [
					[ 'name' => 'refraction-motion-effects', 'conditions' => $this->asset_conditions( 'grow' ) ],
					[ 'name' => 'refraction-motion-effects', 'conditions' => $this->asset_conditions( 'sticky' ) ],
					[ 'name' => 'refraction-motion-effects', 'conditions' => $this->asset_conditions( 'reveal', $is_container ) ],
				],
			],
		] );

		$element->add_control( 'rf_scroll_preset', [
			'label' => esc_html__( 'Preset', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None: set the effects below', 'refraction' ),
				'far' => esc_html__( 'Far layer (slow)', 'refraction' ),
				'mid' => esc_html__( 'Middle layer', 'refraction' ),
				'near' => esc_html__( 'Near layer (fast)', 'refraction' ),
				'float' => esc_html__( 'Float and turn', 'refraction' ),
				'drift-left' => esc_html__( 'Drift left', 'refraction' ),
				'drift-right' => esc_html__( 'Drift right', 'refraction' ),
				'depth' => esc_html__( 'Come closer', 'refraction' ),
			],
			'description' => esc_html__( 'For layered art: give the pieces of an illustration different layers so they move at different speeds while scrolling.', 'refraction' ),
			'frontend_available' => true,
		] );

		$effects = [
			'ty' => [ esc_html__( 'Vertical Scroll', 'refraction' ), [ '' => esc_html__( 'Up', 'refraction' ), 'down' => esc_html__( 'Down', 'refraction' ) ], 'speed', esc_html__( 'Speed', 'refraction' ), 10 ],
			'tx' => [ esc_html__( 'Horizontal Scroll', 'refraction' ), [ '' => esc_html__( 'Left', 'refraction' ), 'right' => esc_html__( 'Right', 'refraction' ) ], 'speed', esc_html__( 'Speed', 'refraction' ), 10 ],
			'fade' => [ esc_html__( 'Transparency', 'refraction' ), $this->fade_options(), 'level', esc_html__( 'Level', 'refraction' ), 10 ],
			'blur' => [ esc_html__( 'Blur', 'refraction' ), $this->fade_options(), 'level', esc_html__( 'Level (px)', 'refraction' ), 20 ],
			'rotate' => [ esc_html__( 'Rotate', 'refraction' ), [ '' => esc_html__( 'Left', 'refraction' ), 'right' => esc_html__( 'Right', 'refraction' ) ], 'speed', esc_html__( 'Speed', 'refraction' ), 10 ],
			'scale' => [ esc_html__( 'Scale', 'refraction' ), [ '' => esc_html__( 'Scale up', 'refraction' ), 'down' => esc_html__( 'Scale down', 'refraction' ) ], 'speed', esc_html__( 'Speed', 'refraction' ), 10 ],
		];

		foreach ( $effects as $key => list( $label, $directions, $amount_key, $amount_label, $max ) ) {
			$on = "rf_scroll_{$key}";

			$element->add_control( $on, [
				'label' => $label,
				'type' => Controls_Manager::SWITCHER,
				'frontend_available' => true,
				'separator' => 'before',
				'condition' => [ 'rf_scroll_preset' => '' ],
			] );

			$element->add_control( "{$on}_dir", [
				'label' => esc_html__( 'Direction', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'options' => $directions,
				'default' => '',
				'frontend_available' => true,
				'condition' => [ $on => 'yes', 'rf_scroll_preset' => '' ],
			] );

			$element->add_control( "{$on}_{$amount_key}", [
				'label' => $amount_label,
				'type' => Controls_Manager::NUMBER,
				'min' => 0,
				'max' => $max,
				'step' => 0.5,
				'placeholder' => 'level' === $amount_key ? '5' : '4',
				'frontend_available' => true,
				'condition' => [ $on => 'yes', 'rf_scroll_preset' => '' ],
			] );

			$element->add_control( "{$on}_start", [
				'label' => esc_html__( 'Viewport start (%)', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'min' => 0,
				'max' => 100,
				'placeholder' => '0',
				'frontend_available' => true,
				'condition' => [ $on => 'yes', 'rf_scroll_preset' => '' ],
			] );

			$element->add_control( "{$on}_end", [
				'label' => esc_html__( 'Viewport end (%)', 'refraction' ),
				'type' => Controls_Manager::NUMBER,
				'min' => 0,
				'max' => 100,
				'placeholder' => '100',
				'frontend_available' => true,
				'condition' => [ $on => 'yes', 'rf_scroll_preset' => '' ],
			] );
		}

		$devices = self::device_options();

		$element->add_control( 'rf_scroll_devices', [
			'label' => esc_html__( 'Apply effects on', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => $devices,
			'description' => esc_html__( 'Leave empty to apply on every device.', 'refraction' ),
			'frontend_available' => true,
			'separator' => 'before',
		] );

		$element->add_control( 'rf_scroll_relative', [
			'label' => esc_html__( 'Relative to', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => esc_html__( 'Viewport', 'refraction' ),
				'page' => esc_html__( 'Entire page', 'refraction' ),
			],
			'default' => '',
			'frontend_available' => true,
		] );

		$element->end_controls_section();
	}

	private function fade_options(): array {
		return [
			'' => esc_html__( 'Fade in', 'refraction' ),
			'out' => esc_html__( 'Fade out', 'refraction' ),
			'in-out' => esc_html__( 'Fade in, then out', 'refraction' ),
			'out-in' => esc_html__( 'Fade out, then in', 'refraction' ),
		];
	}

	// ------------------------------------------------------------------ mouse

	private function register_mouse_controls( Element_Base $element ) {
		$element->start_controls_section( 'section_rf_mouse', [
			'label' => esc_html__( 'Mouse Effects', 'refraction' ),
			'tab' => Controls_Manager::TAB_ADVANCED,
		] );

		$element->add_control( 'rf_mouse_track', [
			'label' => esc_html__( 'Mouse Track', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'frontend_available' => true,
		] );

		$element->add_control( 'rf_mouse_track_dir', [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => esc_html__( 'Opposite to the cursor', 'refraction' ),
				'direct' => esc_html__( 'Follow the cursor', 'refraction' ),
			],
			'default' => '',
			'frontend_available' => true,
			'condition' => [ 'rf_mouse_track' => 'yes' ],
		] );

		$element->add_control( 'rf_mouse_track_speed', [
			'label' => esc_html__( 'Speed', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 10,
			'step' => 0.1,
			'placeholder' => '1',
			'frontend_available' => true,
			'condition' => [ 'rf_mouse_track' => 'yes' ],
		] );

		$element->add_control( 'rf_mouse_tilt', [
			'label' => esc_html__( '3D Tilt', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'separator' => 'before',
			'frontend_available' => true,
		] );

		$element->add_control( 'rf_mouse_tilt_intensity', [
			'label' => esc_html__( 'Intensity', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 10,
			'step' => 0.5,
			'placeholder' => '4',
			'frontend_available' => true,
			'condition' => [ 'rf_mouse_tilt' => 'yes' ],
		] );

		$element->add_control( 'rf_mouse_tilt_keep', [
			'label' => esc_html__( 'Keep the tilt when the mouse leaves', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Off: the element returns to flat.', 'refraction' ),
			'frontend_available' => true,
			'condition' => [ 'rf_mouse_tilt' => 'yes' ],
		] );

		$devices = self::device_options();

		$element->add_control( 'rf_mouse_devices', [
			'label' => esc_html__( 'Apply effects on', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => $devices,
			'description' => esc_html__( 'Leave empty for desktop only.', 'refraction' ),
			'frontend_available' => true,
			'separator' => 'before',
		] );

		$element->end_controls_section();
	}

	// ----------------------------------------------------------------- sticky

	private function register_sticky_controls( Element_Base $element ) {
		$element->start_controls_section( 'section_rf_sticky', [
			'label' => esc_html__( 'Sticky', 'refraction' ),
			'tab' => Controls_Manager::TAB_ADVANCED,
		] );

		$element->add_control( 'rf_sticky', [
			'label' => esc_html__( 'Sticky', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'top' => esc_html__( 'Top', 'refraction' ),
				'bottom' => esc_html__( 'Bottom', 'refraction' ),
			],
			'default' => '',
			'frontend_available' => true,
		] );

		$condition = [ 'rf_sticky!' => '' ];
		$devices = self::device_options();

		$element->add_control( 'rf_sticky_on', [
			'label' => esc_html__( 'Sticky on', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => $devices,
			'description' => esc_html__( 'Leave empty for every device.', 'refraction' ),
			'frontend_available' => true,
			'condition' => $condition,
		] );

		$element->add_control( 'rf_sticky_offset', [
			'label' => esc_html__( 'Offset (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 1000,
			'placeholder' => '0',
			'frontend_available' => true,
			'condition' => $condition,
		] );

		$element->add_control( 'rf_sticky_effects_offset', [
			'label' => esc_html__( 'Effects offset (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 5000,
			'placeholder' => '0',
			'description' => esc_html__( 'Scroll distance after which the scrolled style below applies.', 'refraction' ),
			'frontend_available' => true,
			'condition' => $condition,
		] );

		$element->add_control( 'rf_sticky_parent', [
			'label' => esc_html__( 'Stay in column', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'description' => esc_html__( 'Stops at the bottom (or top) edge of the parent container or column.', 'refraction' ),
			'frontend_available' => true,
			'condition' => $condition,
		] );

		$element->add_control( 'rf_sticky_shrink', [
			'label' => esc_html__( 'Shrink when scrolled', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'prefix_class' => 'rf-sticky-shrink-',
			'separator' => 'before',
			'condition' => $condition,
		] );

		$element->add_control( 'rf_sticky_shrink_padding', [
			'label' => esc_html__( 'Padding when scrolled (px)', 'refraction' ),
			'type' => Controls_Manager::NUMBER,
			'min' => 0,
			'max' => 200,
			'placeholder' => '8',
			'selectors' => [
				'{{WRAPPER}}.rf-sticky--effects' => 'padding-top: {{VALUE}}px; padding-bottom: {{VALUE}}px; --padding-top: {{VALUE}}px; --padding-bottom: {{VALUE}}px;',
			],
			'condition' => $condition + [ 'rf_sticky_shrink' => 'yes' ],
		] );

		$element->add_control( 'rf_sticky_solid', [
			'label' => esc_html__( 'Background when scrolled', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'For a transparent header that turns solid.', 'refraction' ),
			'selectors' => [
				'{{WRAPPER}}.rf-sticky--effects' => 'background-color: {{VALUE}} !important; --background-color: {{VALUE}};',
			],
			'condition' => $condition,
		] );

		$element->end_controls_section();
	}

	// ----------------------------------------------------------------- output

	public function register_assets() {
		$min = Utils::is_script_debug() ? '' : '.min';

		wp_register_script( 'refraction-motion-effects', REFRACTION_ASSETS_URL . 'js/motion-effects-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
		wp_register_script( 'refraction-sticky', REFRACTION_ASSETS_URL . 'js/sticky-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
		wp_register_script( 'refraction-page-scroll', REFRACTION_ASSETS_URL . 'js/page-scroll-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
		wp_register_script( 'refraction-page-scroll-editor', REFRACTION_ASSETS_URL . 'js/page-scroll-editor' . $min . '.js', [ 'refraction-page-scroll' ], REFRACTION_VERSION, true );
		wp_register_script( 'refraction-reveal', REFRACTION_ASSETS_URL . 'js/reveal-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
		wp_register_script( 'refraction-grow', REFRACTION_ASSETS_URL . 'js/grow-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
		wp_register_script( 'refraction-grow-editor', REFRACTION_ASSETS_URL . 'js/grow-editor' . $min . '.js', [ 'refraction-grow', 'refraction-anime' ], REFRACTION_VERSION, true );
		wp_register_style( 'refraction-motion-effects', REFRACTION_ASSETS_URL . 'css/modules/motion-effects/frontend' . $min . '.css', [], REFRACTION_VERSION );
	}

	public function enqueue_for_preview() {
		wp_enqueue_script( 'refraction-motion-effects' );
		wp_enqueue_script( 'refraction-sticky' );
		wp_enqueue_script( 'refraction-reveal' );
		wp_enqueue_script( 'refraction-grow-editor' );
		wp_enqueue_script( 'refraction-page-scroll-editor' );
		wp_localize_script( 'refraction-page-scroll-editor', 'refractionPageScrollText', [
			'trying' => esc_html__( 'Trying the page\'s scrolling', 'refraction' ),
			'stop' => esc_html__( 'Stop', 'refraction' ),
			'reduced' => esc_html__( 'Your computer asks for reduced motion, so the page scrolls as usual here.', 'refraction' ),
		] + self::page_scroll_labels() );
		wp_enqueue_style( 'refraction-motion-effects' );
	}

	/** @param \Refraction\Element_Base $element */
	public function maybe_enqueue( $element ) {
		$settings = Pure_Reveal_Settings::with_preset( $element->get_settings() );

		if ( Pure_Motion_Settings::uses_motion( $settings ) ) {
			wp_enqueue_script( 'refraction-motion-effects' );
		}

		if ( Pure_Reveal_Settings::uses_reveal( $settings ) ) {
			wp_enqueue_script( 'refraction-reveal' );
			wp_enqueue_style( 'refraction-motion-effects' );
		}

		if ( 'container' === $element->get_type() && Pure_Grow_Settings::uses_grow( $settings ) ) {
			wp_enqueue_script( 'refraction-grow' );
			wp_enqueue_style( 'refraction-motion-effects' );
		}

		if ( Pure_Sticky_Settings::uses_sticky( $settings ) ) {
			wp_enqueue_script( 'refraction-sticky' );
			wp_enqueue_style( 'refraction-motion-effects' );
		}
	}

	/** Prints the clamped config on the wrapper, so the front end never reads raw control values. */
	public function add_attributes( $element ) {
		$settings = Pure_Reveal_Settings::with_preset( $element->get_settings() );
		$devices = array_keys( self::device_options() );

		$grow = 'container' === $element->get_type() ? Pure_Grow_Settings::normalize( $settings, $devices ) : [];

		if ( $grow ) {
			// Both would move and clip the whole container: growing wins (the panel says so).
			$settings['rf_reveal'] = '';
			$element->add_render_attribute( '_wrapper', 'data-rf-grow', wp_json_encode( $grow ) );
			$element->add_render_attribute( '_wrapper', 'class', Pure_Grow_Settings::classes( $grow ) . ' rf-grow-wait' );
		}

		$fx = Pure_Motion_Settings::normalize( $settings, $devices );
		$reveal = Pure_Reveal_Settings::normalize( $settings, $devices );

		if ( $reveal ) {
			// Hidden until the script takes over; a CSS fallback shows it after a few seconds if the script never runs.
			$element->add_render_attribute( '_wrapper', 'data-rf-reveal', wp_json_encode( $reveal ) );
			$element->add_render_attribute( '_wrapper', 'class', 'rf-rv-wait' );
		}

		if ( $fx ) {
			$element->add_render_attribute( '_wrapper', 'data-rf-fx', wp_json_encode( $fx ) );
		}

		$sticky = Pure_Sticky_Settings::normalize( $settings, $devices );

		if ( $sticky ) {
			$element->add_render_attribute( '_wrapper', 'data-rf-sticky', wp_json_encode( $sticky ) );
		}
	}
}
