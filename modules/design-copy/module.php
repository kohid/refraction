<?php
namespace Refraction\Modules\DesignCopy;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as BaseModule;
use Refraction\Modules\DesignCopy\Classes\Design_Source;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Copy Button (0.217.0): Advanced > Copy Button on every widget and container. Visitors get a small button on the site
 * that copies the design; pasted in the editor of any Refraction site (Ctrl+V, or Paste from other site), it is that
 * design, with its pictures brought into that site's library. Only elements it is switched on for are handed out
 * (Design_Source), never the addresses and keys a form or a map holds.
 */
class Module extends BaseModule {

	const SCRIPT = 'refraction-design-copy';
	const STYLE = 'widget-design-copy';

	public function get_name() {
		return 'design-copy';
	}

	public function __construct() {
		parent::__construct();

		foreach ( [ 'common', 'container' ] as $stack ) {
			add_action( "refraction/element/{$stack}/section_effects/after_section_end", [ $this, 'register_controls' ] );
		}

		add_action( 'refraction/frontend/after_register_scripts', [ $this, 'register_assets' ] );
		add_action( 'refraction/frontend/after_register_styles', [ $this, 'register_assets' ] );
		add_action( 'refraction/preview/enqueue_scripts', [ $this, 'enqueue' ] );
		add_action( 'refraction/frontend/before_render', [ $this, 'maybe_enqueue' ] );
		add_action( 'rest_api_init', [ new Design_Source(), 'register' ] );
	}

	/** @param \Refraction\Controls_Stack $element */
	public function register_controls( $element ) {
		$on = [ 'rf_copy' => 'yes' ];
		$js = [ 'frontend_available' => true, 'render_type' => 'none' ];

		$element->start_controls_section( 'section_rf_copy', [
			'label' => esc_html__( 'Copy Button', 'refraction' ),
			'tab' => Controls_Manager::TAB_ADVANCED,
		] );
		$element->add_control( 'rf_copy_assets', [
			'type' => Controls_Manager::HIDDEN,
			'assets' => [
				'scripts' => [ [ 'name' => self::SCRIPT, 'conditions' => [ 'terms' => [ [ 'name' => 'rf_copy', 'operator' => '===', 'value' => 'yes' ] ] ] ] ],
				'styles' => [ [ 'name' => self::STYLE, 'conditions' => [ 'terms' => [ [ 'name' => 'rf_copy', 'operator' => '===', 'value' => 'yes' ] ] ] ] ],
			],
		] );
		$element->add_control( 'rf_copy', $js + [
			'label' => esc_html__( 'Visitors Can Copy This', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => '',
			'description' => esc_html__( 'Shows a button that copies this element, with its settings and what is in it. Anyone can paste it in the editor of their own Refraction site.', 'refraction' ),
		] );
		$element->add_control( 'rf_copy_what', $js + [
			'label' => esc_html__( 'What It Copies', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'self',
			'options' => [
				'self' => esc_html__( 'This element', 'refraction' ),
				'other' => esc_html__( 'Another design', 'refraction' ),
			],
			'condition' => $on,
		] );
		$element->add_control( 'rf_copy_design', [
			'label' => esc_html__( 'Design', 'refraction' ),
			'type' => Controls_Manager::TEXTAREA,
			'render_type' => 'none',
			'rows' => 4,
			'description' => esc_html__( 'Copy the design in the editor (right-click > Copy) and paste it here. For a picture of something that needs data of its own, like a calendar.', 'refraction' ),
			'condition' => $on + [ 'rf_copy_what' => 'other' ],
			'dynamic' => [ 'active' => false ],
		] );
		$element->add_control( 'rf_copy_label', $js + [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Copy', 'refraction' ),
			'condition' => $on,
		] );
		$element->add_control( 'rf_copy_on', $js + [
			'label' => esc_html__( 'Button Sits On', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'self',
			'options' => [
				'self' => esc_html__( 'This element', 'refraction' ),
				'parent' => esc_html__( 'The container around it', 'refraction' ),
				'above' => esc_html__( 'The element above it', 'refraction' ),
			],
			'description' => esc_html__( 'For something small, like a button: the container around it has room. For a section with a menu or a button in its corner: the element above it, like its name.', 'refraction' ),
			'condition' => $on,
		] );
		$element->add_control( 'rf_copy_place', $js + [
			'label' => esc_html__( 'Corner', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'top-end',
			'options' => [
				'top-start' => esc_html__( 'Top left', 'refraction' ),
				'top-end' => esc_html__( 'Top right', 'refraction' ),
				'bottom-start' => esc_html__( 'Bottom left', 'refraction' ),
				'bottom-end' => esc_html__( 'Bottom right', 'refraction' ),
			],
			'condition' => $on,
		] );
		$element->add_control( 'rf_copy_show', $js + [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'always',
			'options' => [
				'always' => esc_html__( 'Always', 'refraction' ),
				'hover' => esc_html__( 'When pointed at (always on touch screens)', 'refraction' ),
			],
			'condition' => $on,
		] );
		$element->add_control( 'rf_copy_background', $js + [
			'label' => esc_html__( 'Button Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'global' => [ 'active' => false ],
			'condition' => $on,
		] );
		$element->add_control( 'rf_copy_color', $js + [
			'label' => esc_html__( 'Text Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'global' => [ 'active' => false ],
			'condition' => $on,
		] );
		$element->end_controls_section();
	}

	public function register_assets() {
		if ( ! wp_script_is( self::SCRIPT, 'registered' ) ) {
			$min = Utils::is_script_debug() ? '' : '.min';
			wp_register_script( self::SCRIPT, REFRACTION_ASSETS_URL . 'js/design-copy-frontend' . $min . '.js', [], REFRACTION_VERSION, true );
			wp_localize_script( self::SCRIPT, 'refractionDesignCopy', [
				'rest' => esc_url_raw( rest_url( Design_Source::ROUTE ) ),
				// Only for someone signed in who looks at a page that is not published.
				'nonce' => is_user_logged_in() ? wp_create_nonce( 'wp_rest' ) : '',
				'copy' => __( 'Copy', 'refraction' ),
				'copying' => __( 'Copying', 'refraction' ),
				'copied' => __( 'Copied', 'refraction' ),
				'how' => __( 'Copied. Open a page in Refraction and press Ctrl+V (⌘V on a Mac).', 'refraction' ),
				'failed' => __( 'This could not be copied. Reload the page and try again.', 'refraction' ),
			] );
		}

		if ( ! wp_style_is( self::STYLE, 'registered' ) ) {
			wp_register_style( self::STYLE, $this->get_css_assets_url( self::STYLE, null, true, true ), [], REFRACTION_VERSION );
		}
	}

	/** The editor's preview always has it, so the button shows as soon as it is switched on. */
	public function enqueue() {
		$this->register_assets();
		wp_enqueue_script( self::SCRIPT );
		wp_enqueue_style( self::STYLE );
	}

	/** @param \Refraction\Element_Base $element */
	public function maybe_enqueue( $element ) {
		if ( 'yes' === $element->get_settings( 'rf_copy' ) ) {
			$this->enqueue();
		}
	}
}
