<?php
namespace Refraction\Modules\LiveBackground;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;
use Refraction\Element_Base;
use Refraction\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Live Background (0.204.0-foundation.6): Style > Live Background on every container: moving colors, fog, waves or
 * particles between the container's own background (color, gradient, picture, video) and its content.
 *
 * Every setting is a custom property on the container (`--rf-live-*`), read by the script; only the look is a class
 * (`rf-live--waves`). So sizes per screen, global colors and Edit Mode need no code of their own.
 * Page Settings > Style has it too (foundation.8): there the settings are written on `.rf-page-back`, a layer behind the whole
 * page that the script makes (page-back.js), and the look on the page as `--rf-page-live`.
 * More looks: effects.js, looks() here, frontend.scss (its colors and plain gradient) and scripts/live-background-pictures.mjs.
 */
class Module extends BaseModule {

	const HANDLE = 'refraction-live-background';

	/** Where the settings are written: the container, or the page's layer. */
	private string $here = '{{WRAPPER}}';

	public function get_name() {
		return 'live-background';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/element/container/section_background/after_section_end', [ $this, 'register_controls' ] );
		add_action( 'refraction/documents/register_controls', [ $this, 'register_page_controls' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'enqueue_for_page' ], 30 );
		add_action( 'refraction/frontend/after_register_scripts', [ $this, 'register_assets' ] );
		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_assets' ] );
		add_action( 'refraction/preview/enqueue_scripts', [ $this, 'enqueue_for_preview' ] );
	}

	public function register_assets() {
		$min = \Refraction\Utils::is_script_debug() ? '' : '.min';

		wp_register_style( self::HANDLE, REFRACTION_ASSETS_URL . 'css/modules/live-background/frontend' . $min . '.css', [], REFRACTION_VERSION );
		wp_register_script( self::HANDLE, REFRACTION_ASSETS_URL . 'js/live-background-frontend' . $min . '.js', [ 'refraction-anime' ], REFRACTION_VERSION, true );
	}

	public function enqueue_for_preview() {
		$this->register_assets();
		wp_enqueue_style( self::HANDLE );
		wp_enqueue_script( self::HANDLE );
	}

	/** Page Settings are not elements: their assets are asked for here. */
	public function enqueue_for_page() {
		if ( ! is_singular() || Plugin::$instance->preview->is_preview_mode() ) {
			return;
		}

		$document = Plugin::$instance->documents->get_doc_for_frontend( get_queried_object_id() );

		if ( $document && $document->is_built_with_refraction() && $document->get_settings( 'rf_live' ) ) {
			$this->enqueue_for_preview();
		}
	}

	/** Group => looks. */
	public static function looks(): array {
		return [
			esc_html__( 'Color and glass', 'refraction' ) => [
				'soft' => esc_html__( 'Soft Colors', 'refraction' ),
				'mesh' => esc_html__( 'Mesh Gradient', 'refraction' ),
				'silk' => esc_html__( 'Silk', 'refraction' ),
				'folds' => esc_html__( 'Silk Waves', 'refraction' ),
				'fluted' => esc_html__( 'Fluted Glass', 'refraction' ),
				'glass' => esc_html__( 'Liquid Glass', 'refraction' ),
				'holo' => esc_html__( 'Holo Foil', 'refraction' ),
				'metal' => esc_html__( 'Liquid Metal', 'refraction' ),
				'heatmap' => esc_html__( 'Heatmap', 'refraction' ),
			],
			esc_html__( 'Light and sky', 'refraction' ) => [
				'orbs' => esc_html__( 'Glow Orbs', 'refraction' ),
				'rays' => esc_html__( 'Light Rays', 'refraction' ),
				'caustics' => esc_html__( 'Caustics', 'refraction' ),
				'lights' => esc_html__( 'Northern Lights', 'refraction' ),
				'aurora' => esc_html__( 'Aurora Flow', 'refraction' ),
				'stars' => esc_html__( 'Starfield', 'refraction' ),
				'bokeh' => esc_html__( 'Bokeh Dust', 'refraction' ),
			],
			esc_html__( 'Air and water', 'refraction' ) => [
				'fog' => esc_html__( 'Fog', 'refraction' ),
				'smoke' => esc_html__( 'Fluid Smoke', 'refraction' ),
				'waves' => esc_html__( 'Waves', 'refraction' ),
				'drops' => esc_html__( 'Drops', 'refraction' ),
				'particles' => esc_html__( 'Particles', 'refraction' ),
				'petals' => esc_html__( 'Cherry Blossom', 'refraction' ),
				'snow' => esc_html__( 'Snowflakes', 'refraction' ),
			],
			esc_html__( 'Print and pattern', 'refraction' ) => [
				'dots' => esc_html__( 'Dot Grid Wave', 'refraction' ),
				'halftone' => esc_html__( 'Halftone', 'refraction' ),
				'riso' => esc_html__( 'Riso Dither', 'refraction' ),
				'shimmer' => esc_html__( 'Noise Shimmer', 'refraction' ),
				'pixels' => esc_html__( 'Pixel Grid', 'refraction' ),
				'ascii' => esc_html__( 'ASCII Plasma', 'refraction' ),
				'lines' => esc_html__( 'Map Lines', 'refraction' ),
				'topo' => esc_html__( 'Topo Lines', 'refraction' ),
			],
		];
	}

	/** Name and the four colors, dark to light. */
	public static function palettes(): array {
		$site = [];

		foreach ( [ 'primary', 'secondary', 'accent', 'text' ] as $name ) {
			$site[] = 'var(--e-global-color-' . $name . ')';
		}

		return [
			'lagoon' => [ esc_html__( 'Lagoon (blue to mint)', 'refraction' ), [ '#0B3C5D', '#1B98A6', '#8FE3CF', '#F4F9E9' ] ],
			'dusk' => [ esc_html__( 'Dusk (violet to peach)', 'refraction' ), [ '#1D1B4C', '#6B4FA0', '#E2789B', '#FFC9A3' ] ],
			'ember' => [ esc_html__( 'Ember (wine to orange)', 'refraction' ), [ '#3B0A1E', '#C8344B', '#FF8A4C', '#FFD9A0' ] ],
			'meadow' => [ esc_html__( 'Meadow (greens)', 'refraction' ), [ '#1F4D3A', '#5FA463', '#C4DB7A', '#F6F1C7' ] ],
			'candy' => [ esc_html__( 'Candy (pink and sky)', 'refraction' ), [ '#FF6FA5', '#FFB3C7', '#A7C7FF', '#FFF2B8' ] ],
			'ice' => [ esc_html__( 'Ice (pale blues)', 'refraction' ), [ '#6F9BD8', '#A9CBEE', '#DCEBFA', '#F5FAFF' ] ],
			'blossom' => [ esc_html__( 'Blossom (pinks)', 'refraction' ), [ '#D24F7E', '#F08DAF', '#F9BDD1', '#FFE8F0' ] ],
			'snow' => [ esc_html__( 'Snow (ice blue to white)', 'refraction' ), [ '#8DB8DE', '#BBD7F0', '#E3F0FB', '#FFFFFF' ] ],
			'ink' => [ esc_html__( 'Ink (greys)', 'refraction' ), [ '#0E1116', '#2A313B', '#596273', '#A4ADBA' ] ],
			'site' => [ esc_html__( 'Your site\'s global colors', 'refraction' ), $site ],
		];
	}

	/**
	 * @param \Refraction\Core\Base\Document $document The page.
	 */
	public function register_page_controls( $document ) {
		if ( in_array( $document->get_name(), [ 'wp-page', 'wp-post', 'landing-page' ], true ) ) {
			$this->register_controls( $document, [], true );
		}
	}

	/**
	 * @param Element_Base|\Refraction\Core\Base\Document $element A container, or a page.
	 * @param array                                         $args    The section it comes after (not used).
	 * @param bool                                          $page    For Page Settings.
	 */
	public function register_controls( $element, $args = [], bool $page = false ) {
		$this->here = $page ? '{{WRAPPER}} > .rf-page-back' : '{{WRAPPER}}';
		$on = [ 'rf_live!' => '' ];
		$looks = [];
		// The look's own colors come from frontend.scss, so nothing is written for them.
		$palettes = [ '' => esc_html__( 'The look\'s own colors', 'refraction' ) ];
		$colors = [ '' => '' ];

		foreach ( self::looks() as $group => $list ) {
			foreach ( $list as $id => $title ) {
				$looks[ $id ] = [ 'title' => $title, 'group' => $group, 'image' => REFRACTION_ASSETS_URL . 'images/live-background/' . $id . '.webp' ];
			}
		}

		foreach ( self::palettes() as $id => $palette ) {
			$palettes[ $id ] = $palette[0];
			$colors[ $id ] = '';

			foreach ( $palette[1] as $i => $color ) {
				$colors[ $id ] .= '--rf-live-c' . ( $i + 1 ) . ':' . $color . ';';
			}
		}

		$palettes['custom'] = esc_html__( 'My own colors', 'refraction' );
		$colors['custom'] = '';

		$element->start_controls_section( 'section_rf_live', [
			'label' => esc_html__( 'Live Background', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$look = $page ? [
			'selectors' => [ '{{WRAPPER}}' => '--rf-page-live: {{VALUE}};' ],
			'description' => esc_html__( 'Stays on the screen behind the page\'s content while it scrolls. Click the chosen one again to remove it.', 'refraction' ),
		] : [
			'prefix_class' => 'rf-live--',
			'description' => esc_html__( 'Moves behind the content, over the container\'s own color, picture or video. Click the chosen one again to remove it.', 'refraction' ),
		];

		$element->add_control( 'rf_live', $look + [
			'label' => esc_html__( 'Look', 'refraction' ),
			'type' => Controls_Manager::VISUAL_CHOICE,
			'label_block' => true,
			'columns' => 3,
			'names' => true,
			'scroll' => true,
			'toggle' => true,
			'default' => '',
			'options' => $looks,
			'render_type' => 'ui',
		] );

		if ( $page ) {
			$element->add_control( 'rf_live_sections', [
				'label' => esc_html__( 'Layer', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '1',
				'options' => [
					'1' => esc_html__( 'Over the sections\' backgrounds', 'refraction' ),
					'0' => esc_html__( 'Behind the sections', 'refraction' ),
				],
				'selectors' => [ $this->here => '--rf-live-sections: {{VALUE}};' ],
				'description' => esc_html__( 'Always under the text and pictures. A look that fills the screen leaves sections with a background picture or video as they are. Behind the sections: only seen where a section has no background.', 'refraction' ),
				'condition' => $on,
			] );
		} else {
			// The script and styles only on pages that use it.
			$used = [ 'terms' => [ [ 'name' => 'rf_live', 'operator' => '!==', 'value' => '' ] ] ];

			$element->add_control( 'rf_live_assets', [
				'type' => Controls_Manager::HIDDEN,
				'assets' => [
					'styles' => [ [ 'name' => self::HANDLE, 'conditions' => $used ] ],
					'scripts' => [ [ 'name' => self::HANDLE, 'conditions' => $used ] ],
				],
			] );
		}

		$element->add_control( 'rf_live_palette', [
			'label' => esc_html__( 'Colors', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => $palettes,
			'selectors_dictionary' => $colors,
			'selectors' => [ $this->here => '{{VALUE}}' ],
			'separator' => 'before',
			'condition' => $on,
		] );

		foreach ( self::palettes()['lagoon'][1] as $i => $color ) {
			$element->add_control( 'rf_live_c' . ( $i + 1 ), [
				/* translators: %d: 1 to 4. */
				'label' => sprintf( esc_html__( 'Color %d', 'refraction' ), $i + 1 ),
				'type' => Controls_Manager::COLOR,
				'alpha' => false,
				'default' => $color,
				'selectors' => [ $this->here => '--rf-live-c' . ( $i + 1 ) . ': {{VALUE}};' ],
				'condition' => $on + [ 'rf_live_palette' => 'custom' ],
			] );
		}

		$element->add_control( 'rf_live_ground', [
			'label' => esc_html__( 'Ground', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '1',
			'options' => [
				'1' => esc_html__( 'Filled with the first color', 'refraction' ),
				'0' => $page ? esc_html__( 'See-through: the page background shows', 'refraction' ) : esc_html__( 'See-through: your background shows', 'refraction' ),
			],
			'selectors' => [ $this->here => '--rf-live-ground: {{VALUE}};' ],
			'condition' => [ 'rf_live' => [ 'folds', 'holo', 'orbs', 'rays', 'caustics', 'aurora', 'stars', 'bokeh', 'smoke', 'dots', 'halftone', 'riso', 'shimmer', 'ascii', 'topo' ] ],
		] );

		$this->slider( $element, 'opacity', esc_html__( 'Opacity', 'refraction' ), 5, 100, 100, $on, true );
		$this->slider( $element, 'speed', esc_html__( 'Speed', 'refraction' ), 0, 300, 100, $on );
		$this->slider( $element, 'size', esc_html__( 'Size', 'refraction' ), 25, 300, 100, $on, true );
		$this->slider( $element, 'amount', esc_html__( 'How Much', 'refraction' ), 0, 100, 50, [ 'rf_live!' => [ '', 'soft', 'silk', 'mesh' ] ], true );

		$element->add_control( 'rf_live_angle', [
			'label' => esc_html__( 'Direction', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '90',
			'options' => [
				'90' => esc_html__( 'Up', 'refraction' ),
				'45' => esc_html__( 'Up and right', 'refraction' ),
				'0' => esc_html__( 'Right', 'refraction' ),
				'-45' => esc_html__( 'Down and right', 'refraction' ),
				'-90' => esc_html__( 'Down', 'refraction' ),
				'-135' => esc_html__( 'Down and left', 'refraction' ),
				'180' => esc_html__( 'Left', 'refraction' ),
				'135' => esc_html__( 'Up and left', 'refraction' ),
			],
			'selectors' => [ $this->here => '--rf-live-angle: {{VALUE}};' ],
			'condition' => [ 'rf_live' => [ 'fog', 'particles', 'dots', 'stars', 'bokeh' ] ],
		] );

		$element->add_control( 'rf_live_from', [
			'label' => esc_html__( 'Light Comes From', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '-90',
			'options' => [
				'-90' => esc_html__( 'The top', 'refraction' ),
				'-45' => esc_html__( 'The top left', 'refraction' ),
				'-135' => esc_html__( 'The top right', 'refraction' ),
				'0' => esc_html__( 'The left', 'refraction' ),
				'180' => esc_html__( 'The right', 'refraction' ),
				'90' => esc_html__( 'The bottom', 'refraction' ),
				'45' => esc_html__( 'The bottom left', 'refraction' ),
				'135' => esc_html__( 'The bottom right', 'refraction' ),
			],
			'selectors' => [ $this->here => '--rf-live-angle: {{VALUE}};' ],
			'condition' => [ 'rf_live' => 'rays' ],
		] );

		// The same property as Direction and Light Comes From: only one of them is there.
		$element->add_control( 'rf_live_fall', [
			'label' => esc_html__( 'Wind', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '-72',
			'options' => [
				'-90' => esc_html__( 'None: straight down', 'refraction' ),
				'-72' => esc_html__( 'Light, to the right', 'refraction' ),
				'-40' => esc_html__( 'Strong, to the right', 'refraction' ),
				'-108' => esc_html__( 'Light, to the left', 'refraction' ),
				'-140' => esc_html__( 'Strong, to the left', 'refraction' ),
			],
			'selectors' => [ $this->here => '--rf-live-angle: {{VALUE}};' ],
			'condition' => [ 'rf_live' => [ 'petals', 'snow' ] ],
		] );

		$this->slider( $element, 'pointer', esc_html__( 'Reacts To The Pointer', 'refraction' ), 0, 100, 50, $on, false, esc_html__( 'How strongly it answers the mouse or a finger. 0: not at all.', 'refraction' ) );

		$element->add_control( 'rf_live_where', [
			'label' => esc_html__( 'Where It Shows', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'Everywhere', 'refraction' ),
				'top' => esc_html__( 'From the top', 'refraction' ),
				'bottom' => esc_html__( 'From the bottom', 'refraction' ),
				'left' => esc_html__( 'From the left', 'refraction' ),
				'right' => esc_html__( 'From the right', 'refraction' ),
				'middle' => esc_html__( 'In the middle', 'refraction' ),
				'edges' => esc_html__( 'Around the edges (calm behind text)', 'refraction' ),
			],
			'selectors_dictionary' => [
				'top' => 'linear-gradient(to bottom, #000, transparent var(--rf-live-reach, 70%))',
				'bottom' => 'linear-gradient(to top, #000, transparent var(--rf-live-reach, 70%))',
				'left' => 'linear-gradient(to right, #000, transparent var(--rf-live-reach, 70%))',
				'right' => 'linear-gradient(to left, #000, transparent var(--rf-live-reach, 70%))',
				'middle' => 'radial-gradient(closest-side, #000, transparent var(--rf-live-reach, 70%))',
				'edges' => 'radial-gradient(farthest-side, transparent calc(100% - var(--rf-live-reach, 70%)), #000)',
			],
			'selectors' => [ $this->here => '--rf-live-mask: {{VALUE}};' ],
			'separator' => 'before',
			'condition' => $on,
		] );

		$element->add_responsive_control( 'rf_live_reach', [
			'label' => esc_html__( 'How Far It Fades', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 10, 'max' => 100 ] ],
			'default' => [ 'unit' => 'px', 'size' => 70 ],
			'selectors' => [ $this->here => '--rf-live-reach: {{SIZE}}%;' ],
			'condition' => $on + [ 'rf_live_where!' => '' ],
		] );

		$element->add_responsive_control( 'rf_live_move', [
			'label' => esc_html__( 'On This Screen Size', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '1',
			'options' => [
				'1' => esc_html__( 'Moves', 'refraction' ),
				'0' => esc_html__( 'Stands still', 'refraction' ),
				'-1' => esc_html__( 'Hidden', 'refraction' ),
			],
			'selectors' => [ $this->here => '--rf-live-move: {{VALUE}};' ],
			'description' => esc_html__( 'It always stands still for visitors who ask for less motion, and on devices that are too slow for it.', 'refraction' ),
			'separator' => 'before',
			'condition' => $on,
		] );

		$element->end_controls_section();
	}

	private function slider( $element, string $name, string $label, int $min, int $max, int $default, array $condition, bool $per_screen = false, string $description = '' ) {
		$args = [
			'label' => $label . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => $min, 'max' => $max ] ],
			'default' => [ 'unit' => 'px', 'size' => $default ],
			'selectors' => [ $this->here => '--rf-live-' . $name . ': {{SIZE}};' ],
			'condition' => $condition,
		];

		if ( $description ) {
			$args['description'] = $description;
		}

		if ( $per_screen ) {
			$element->add_responsive_control( 'rf_live_' . $name, $args );
		} else {
			$element->add_control( 'rf_live_' . $name, $args );
		}
	}
}
