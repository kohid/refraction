<?php
namespace Refraction\Modules\FloatingContainer\Widgets;

use Refraction\Control_Media;
use Refraction\Controls_Manager;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Modules\Interactions\Widgets\Phone_Showcase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Device Showcase (0.187.0): a laptop, a tablet or a phone showing one screen, with floating cards around it, like
 * Phone Showcase without the steps, text and buttons. Each floating card is an empty Container (Floating Container's
 * items: they float, answer the mouse and, in the editor, are dragged into place), placed in % of the device.
 *
 * Content > Device: the kind (Laptop, Tablet, Phone), then the model of that kind, its colour, the screen picture.
 * Content > Layout: the device on the Left, in the Center or on the Right (per screen size), its width, and the cards
 * where they were put or one under another (phones). Phones and tablets are Phone Showcase's frames (its stylesheet);
 * the laptop is drawn here (assets/scss/frontend.scss). The editor preview draws the same device (content_template).
 */
class Device_Showcase extends Floating_Container {

	/** Where the first cards sit, in % of the device: one upper left, one right, one lower left, partly over its edges. */
	const STARTS = [
		[ -22, 12 ],
		[ 72, 38 ],
		[ -14, 70 ],
	];

	public function get_name() {
		return 'refraction-device-showcase';
	}

	public function get_title() {
		return esc_html__( 'Device Showcase', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-device-laptop';
	}

	public function get_keywords() {
		return [ 'device', 'laptop', 'tablet', 'phone', 'mockup', 'screen', 'showcase', 'floating', 'cards', 'app', 'website' ];
	}

	/** The cards' stylesheet, and Phone Showcase's (the phone and tablet frames). */
	public function get_style_depends(): array {
		return [ 'widget-floating-container', 'refraction-interactions' ];
	}

	protected function get_html_wrapper_class() {
		return 'refraction-widget-device-showcase';
	}

	protected function get_default_children_title() {
		/* translators: %d: Card index. */
		return esc_html__( 'Floating Card #%d', 'refraction' );
	}

	protected function items_section_label(): string {
		return esc_html__( 'Floating Cards', 'refraction' );
	}

	// ---------------------------------------------------------------- the device library

	/**
	 * Every model by kind: [ label, aspect ratio (width / height), corner radius, bezel (shares of the width), cutout,
	 * frame family ]. Phones and tablets use Phone Showcase's frames (the family is its class); laptops are drawn here.
	 */
	public static function library(): array {
		$phones = [];

		foreach ( Phone_Showcase::devices() as $key => $device ) {
			if ( 0 !== strpos( $key, 'tablet' ) ) {
				$phones[ $key ] = [ $device[0], $device[1], $device[2], $device[3], $device[4], $key ];
			}
		}

		return [
			'laptop' => [
				'notch' => [ __( 'Laptop with a camera notch, thin bezels', 'refraction' ), 0, 0, 0, '', 'laptop' ],
				'camera' => [ __( 'Laptop with a camera dot', 'refraction' ), 0, 0, 0, '', 'laptop' ],
				'classic' => [ __( 'Laptop with wide bezels', 'refraction' ), 0, 0, 0, '', 'laptop' ],
			],
			'tablet' => [
				'tablet' => [ __( 'Tablet, upright', 'refraction' ), 0.72, 0.06, 0.045, 'dot', 'tablet' ],
				'tablet-slim' => [ __( 'Tablet with thin bezels, upright', 'refraction' ), 0.75, 0.045, 0.028, 'dot', 'tablet' ],
				'tablet-mini' => [ __( 'Small tablet, upright', 'refraction' ), 0.66, 0.07, 0.05, 'dot', 'tablet' ],
				'tablet-wide' => [ __( 'Tablet, sideways', 'refraction' ), 1.39, 0.045, 0.032, 'dot-side', 'tablet-wide' ],
				'tablet-wide-slim' => [ __( 'Tablet with thin bezels, sideways', 'refraction' ), 1.43, 0.032, 0.02, 'dot-side', 'tablet-wide' ],
			],
			'phone' => $phones,
		];
	}

	/** The kinds and their first model. */
	const KINDS = [
		'laptop' => 'notch',
		'tablet' => 'tablet',
		'phone' => 'island',
	];

	/** Without a colour chosen: a black phone and tablet, a silver laptop. */
	const USUAL_COLOR = [
		'laptop' => 'silver',
		'tablet' => 'black',
		'phone' => 'black',
	];

	/** What the editor's template needs to draw the same device: the library, colours and words. */
	private static function template_data(): array {
		$colors = [];

		foreach ( Phone_Showcase::colors() as $key => $color ) {
			$colors[ $key ] = $color[1];
		}

		$library = [];

		foreach ( self::library() as $kind => $models ) {
			foreach ( $models as $key => $model ) {
				$library[ $kind ][ $key ] = array_slice( $model, 1 );
			}
		}

		return [
			'library' => $library,
			'kinds' => self::KINDS,
			'usual' => self::USUAL_COLOR,
			'colors' => $colors,
			'status' => [
				'dark' => Phone_Showcase::status_bar_html( 'dark', '%TIME%' ),
				'light' => Phone_Showcase::status_bar_html( 'light', '%TIME%' ),
			],
		];
	}

	// ---------------------------------------------------------------- controls

	protected function register_controls() {
		$this->register_device_controls();
		$this->register_items_controls();
		$this->register_layout_controls();
		$this->register_float_controls();
		$this->register_device_style_controls();
		$this->register_hover_controls();
	}

	private function register_device_controls() {
		$this->start_controls_section( 'section_device', [ 'label' => esc_html__( 'Device', 'refraction' ) ] );

		$this->add_control( 'device_type', [
			'label' => esc_html__( 'Device', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'phone',
			'toggle' => false,
			'options' => [
				'laptop' => [ 'title' => esc_html__( 'Laptop', 'refraction' ), 'icon' => 'rficon-device-laptop' ],
				'tablet' => [ 'title' => esc_html__( 'Tablet', 'refraction' ), 'icon' => 'rficon-device-tablet' ],
				'phone' => [ 'title' => esc_html__( 'Phone', 'refraction' ), 'icon' => 'rficon-device-mobile' ],
			],
		] );

		foreach ( self::library() as $kind => $models ) {
			$options = [];

			foreach ( $models as $key => $model ) {
				$options[ $key ] = $model[0];
			}

			$this->add_control( $kind . '_model', [
				'label' => [
					'laptop' => esc_html__( 'Laptop', 'refraction' ),
					'tablet' => esc_html__( 'Tablet', 'refraction' ),
					'phone' => esc_html__( 'Phone', 'refraction' ),
				][ $kind ],
				'type' => Controls_Manager::SELECT,
				'default' => self::KINDS[ $kind ],
				'options' => $options,
				'condition' => [ 'device_type' => $kind ],
			] );
		}

		$colors = [ '' => esc_html__( 'Usual (black phone and tablet, silver laptop)', 'refraction' ) ];

		foreach ( Phone_Showcase::colors() as $key => $color ) {
			$colors[ $key ] = $color[0];
		}

		$this->add_control( 'color', [
			'label' => esc_html__( 'Color', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => $colors,
		] );

		$this->add_control( 'color_custom', [
			'label' => esc_html__( 'Frame Color', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-phone, {{WRAPPER}} .rf-laptop' => '--rf-phone-color: {{VALUE}};' ],
			'condition' => [ 'color' => 'custom' ],
		] );

		$this->add_control( 'screen', [
			'label' => esc_html__( 'Screen', 'refraction' ),
			'type' => Controls_Manager::MEDIA,
			'dynamic' => [ 'active' => true ],
			'separator' => 'before',
			'description' => esc_html__( 'A screenshot of the site or app, as tall as the screen or taller. Empty: a plain screen.', 'refraction' ),
		] );

		$this->add_control( 'screen_fit', [
			'label' => esc_html__( 'Screenshot', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'cover',
			'options' => [
				'cover' => esc_html__( 'Fill the screen (from the top)', 'refraction' ),
				'scroll' => esc_html__( 'Full width, a long one scrolls inside the screen', 'refraction' ),
				'contain' => esc_html__( 'Whole screenshot visible', 'refraction' ),
			],
		] );

		$this->add_control( 'screen_bg', [
			'label' => esc_html__( 'Screen Background', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-ds__screen' => 'background: {{VALUE}};' ],
		] );

		$this->add_control( 'status_bar', [
			'label' => esc_html__( 'Status Bar (time, signal, battery)', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'dark',
			'options' => [
				'dark' => esc_html__( 'Dark, for light screens', 'refraction' ),
				'light' => esc_html__( 'Light, for dark screens', 'refraction' ),
				'' => esc_html__( 'None (the screenshot has its own)', 'refraction' ),
			],
			'condition' => [ 'device_type!' => 'laptop' ],
		] );

		$this->add_control( 'status_time', [
			'label' => esc_html__( 'Time Shown', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => '9:41',
			'condition' => [
				'device_type!' => 'laptop',
				'status_bar!' => '',
			],
		] );

		$this->end_controls_section();
	}

	private function register_layout_controls() {
		$this->start_controls_section( 'section_layout', [ 'label' => esc_html__( 'Layout', 'refraction' ) ] );

		// Physical sides (left stays left on a right-to-left site), as the icons show.
		$this->add_responsive_control( 'device_side', [
			'label' => esc_html__( 'Device On The', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'default' => 'center',
			'tablet_default' => 'center',
			'mobile_default' => 'center',
			'toggle' => false,
			'options' => [
				'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'selectors_dictionary' => [
				'left' => '--rf-ds-ml: 0px; --rf-ds-mr: auto;',
				'center' => '--rf-ds-ml: auto; --rf-ds-mr: auto;',
				'right' => '--rf-ds-ml: auto; --rf-ds-mr: 0px;',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'device_width', [
			'label' => esc_html__( 'Device Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%', 'vw' ],
			'range' => [ 'px' => [ 'min' => 120, 'max' => 1400 ], '%' => [ 'min' => 10, 'max' => 100 ], 'vw' => [ 'min' => 10, 'max' => 100 ] ],
			'description' => esc_html__( 'Empty: 300px for a phone, 420px for an upright tablet, 600px sideways, 680px for a laptop (never wider than the space it has).', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-ds-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'layout', [
			'label' => esc_html__( 'Floating Cards', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'free',
			'tablet_default' => 'free',
			'mobile_default' => 'stack',
			'options' => [
				'free' => esc_html__( 'Where I put them, around the device', 'refraction' ),
				'stack' => esc_html__( 'One under another, below the device', 'refraction' ),
			],
			'description' => esc_html__( 'Per screen size. Below the device suits phones, where cards around it would cover it or run off the screen; they keep floating.', 'refraction' ),
			'separator' => 'before',
			'selectors_dictionary' => [
				'free' => '--rf-fc-display: block; --rf-fc-pos: absolute; --rf-fc-sw: initial; --rf-ds-fc-pos: absolute; --rf-ds-fc-mt: 0px;',
				'stack' => '--rf-fc-display: flex; --rf-fc-pos: static; --rf-fc-sw: var(--rf-fc-stack-w, 100%); --rf-ds-fc-pos: relative; --rf-ds-fc-mt: var(--rf-fc-gap);',
			],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '{{VALUE}}' ],
		] );

		$this->add_responsive_control( 'stack_gap', [
			'label' => esc_html__( 'Below The Device: Space Between', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', 'em' ],
			'range' => [ 'px' => [ 'max' => 120 ], 'em' => [ 'max' => 8 ] ],
			'default' => [ 'unit' => 'px', 'size' => 32 ],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-fc-gap: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stack_width', [
			'label' => esc_html__( 'Below The Device: Card Width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%', 'px' ],
			'range' => [ '%' => [ 'min' => 20, 'max' => 100 ], 'px' => [ 'min' => 120, 'max' => 900 ] ],
			'default' => [ 'unit' => '%', 'size' => 100 ],
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-fc-stack-w: {{SIZE}}{{UNIT}};' ],
		] );

		$this->add_responsive_control( 'stack_align', [
			'label' => esc_html__( 'Below The Device: Align', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
			],
			'default' => 'center',
			'selectors' => [ '{{WRAPPER}} .rf-ds' => '--rf-fc-align: {{VALUE}};' ],
		] );

		$this->end_controls_section();
	}

	private function register_device_style_controls() {
		$this->start_controls_section( 'section_style_device', [
			'label' => esc_html__( 'Device', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );

		$this->add_control( 'glow', [
			'label' => esc_html__( 'Glow Behind The Device', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => '--rf-ds-glow: {{VALUE}};' ],
		] );

		$this->add_responsive_control( 'glow_size', [
			'label' => esc_html__( 'Glow Size', 'refraction' ) . ' (%)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => '--rf-ds-glow-size: {{SIZE}}%;' ],
			'condition' => [ 'glow!' => '' ],
		] );

		$this->add_group_control( Group_Control_Box_Shadow::get_type(), [
			'name' => 'device_shadow',
			'selector' => '{{WRAPPER}} .rf-phone__body, {{WRAPPER}} .rf-laptop__lid',
		] );

		$this->add_responsive_control( 'device_rotate', [
			'label' => esc_html__( 'Tilt', 'refraction' ) . ' (deg)',
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => -45, 'max' => 45 ] ],
			'selectors' => [ '{{WRAPPER}} .rf-ds__device' => 'rotate: {{SIZE}}deg;' ],
		] );

		$this->add_control( 'device_float', [
			'label' => esc_html__( 'Device Floats Gently', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'prefix_class' => 'rf-ds-float-',
			'description' => esc_html__( 'Up and down, slowly. Visitors who ask for less motion see it still.', 'refraction' ),
		] );

		$this->end_controls_section();
	}

	// ---------------------------------------------------------------- output

	/** The kind and model asked for, or the first of the kind. */
	private static function pick( array $s ): array {
		$kind = isset( self::KINDS[ $s['device_type'] ?? '' ] ) ? $s['device_type'] : 'phone';
		$models = self::library()[ $kind ];
		$key = (string) ( $s[ $kind . '_model' ] ?? '' );

		return [ $kind, isset( $models[ $key ] ) ? $key : self::KINDS[ $kind ], $models ];
	}

	private function device_html( array $s ): string {
		[ $kind, $key, $models ] = self::pick( $s );
		[ , $ratio, $radius, $bezel, $cut, $family ] = $models[ $key ];
		$colors = Phone_Showcase::colors();
		$color_key = (string) ( $s['color'] ?? '' );
		$color_key = '' === $color_key ? self::USUAL_COLOR[ $kind ] : $color_key;
		$color = 'custom' === $color_key || 'outline' === $family ? '' : ( $colors[ $color_key ][1] ?? '' );
		$color_css = '' !== $color ? '--rf-phone-color:' . $color . ';' : '';

		$url = (string) ( $s['screen']['url'] ?? '' );
		$screen = '' !== $url
			? '<img class="rf-ds__img" src="' . esc_url( $url ) . '" alt="' . esc_attr( (string) Control_Media::get_image_alt( $s['screen'] ) ) . '" decoding="async" />'
			: '<span class="rf-ds__blank" aria-hidden="true"></span>';

		if ( 'laptop' === $kind ) {
			return '<div class="rf-laptop rf-laptop--' . esc_attr( $key ) . '" style="' . esc_attr( $color_css ) . '">'
				. '<div class="rf-laptop__lid"><div class="rf-laptop__screen rf-ds__screen">' . $screen . '</div><span class="rf-laptop__cam" aria-hidden="true"></span></div>'
				. '<div class="rf-laptop__base" aria-hidden="true"></div></div>';
		}

		$classes = 'rf-phone rf-phone--' . $family . ( $family !== $key ? ' rf-phone--' . $key : '' ) . ' rf-phone--cut-' . $cut;
		$style = sprintf( '--rf-phone-ar:%s;--rf-phone-r:%s;--rf-phone-b:%s;', $ratio, $radius, $bezel ) . $color_css;

		return '<div class="' . esc_attr( $classes ) . '" style="' . esc_attr( $style ) . '"><div class="rf-phone__body">'
			. '<span class="rf-phone__btn rf-phone__btn--a" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--b" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--c" aria-hidden="true"></span>'
			. '<div class="rf-phone__screen rf-ds__screen">' . $screen
			. Phone_Showcase::status_bar_html( (string) ( $s['status_bar'] ?? '' ), (string) ( $s['status_time'] ?? '9:41' ) )
			. '<span class="rf-phone__cutout" aria-hidden="true"></span><span class="rf-phone__bar" aria-hidden="true"></span></div>'
			. '<span class="rf-phone__home" aria-hidden="true"></span></div></div>';
	}

	/** The widget's classes: the kind (its usual width), a wide tablet, how the screenshot fits. */
	private static function root_class( array $s ): string {
		[ $kind, $key, $models ] = self::pick( $s );
		$fit = in_array( $s['screen_fit'] ?? '', [ 'cover', 'scroll', 'contain' ], true ) ? $s['screen_fit'] : 'cover';

		return 'rf-ds rf-ds--' . $kind . ( 'tablet-wide' === $models[ $key ][5] ? ' rf-ds--wide' : '' ) . ' rf-ds--fit-' . $fit;
	}

	protected function render() {
		$s = $this->get_settings_for_display();
		?>
		<div class="<?php echo esc_attr( self::root_class( $s ) ); ?>">
			<div class="rf-ds__stage">
				<div class="rf-ds__device"><?php echo $this->device_html( $s ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped while built. ?></div>
				<div class="rf-fc" data-move-label="<?php echo esc_attr( $this->move_label() ); ?>">
					<?php foreach ( $this->get_children() as $child ) {
						$child->print_element();
					} ?>
				</div>
			</div>
		</div>
		<?php
	}

	/** The editor's preview draws the same device from the same library (the cards go into .rf-fc). */
	protected function content_template() {
		?>
		<#
		var rfDs = <?php echo wp_json_encode( self::template_data() ); ?>;
		var kind = rfDs.kinds[ settings.device_type ] ? settings.device_type : 'phone';
		var models = rfDs.library[ kind ];
		var key = models[ settings[ kind + '_model' ] ] ? settings[ kind + '_model' ] : rfDs.kinds[ kind ];
		var model = models[ key ];
		var family = model[ 4 ];
		var colorKey = settings.color || rfDs.usual[ kind ];
		var color = ( 'custom' === colorKey || 'outline' === family ) ? '' : ( rfDs.colors[ colorKey ] || '' );
		var colorCss = color ? '--rf-phone-color:' + color + ';' : '';
		var fit = [ 'cover', 'scroll', 'contain' ].indexOf( settings.screen_fit ) > -1 ? settings.screen_fit : 'cover';
		var url = settings.screen && settings.screen.url ? settings.screen.url : '';
		var screen = url ? '<img class="rf-ds__img" src="' + _.escape( url ) + '" alt="" />' : '<span class="rf-ds__blank" aria-hidden="true"></span>';
		var root = 'rf-ds rf-ds--' + kind + ( 'tablet-wide' === family ? ' rf-ds--wide' : '' ) + ' rf-ds--fit-' + fit;
		var status = rfDs.status[ settings.status_bar ] ? rfDs.status[ settings.status_bar ].replace( '%TIME%', _.escape( settings.status_time || '' ) ) : '';
		var device;

		if ( 'laptop' === kind ) {
			device = '<div class="rf-laptop rf-laptop--' + key + '" style="' + colorCss + '"><div class="rf-laptop__lid"><div class="rf-laptop__screen rf-ds__screen">' + screen + '</div><span class="rf-laptop__cam" aria-hidden="true"></span></div><div class="rf-laptop__base" aria-hidden="true"></div></div>';
		} else {
			device = '<div class="rf-phone rf-phone--' + family + ( family !== key ? ' rf-phone--' + key : '' ) + ' rf-phone--cut-' + model[ 3 ] + '" style="--rf-phone-ar:' + model[ 0 ] + ';--rf-phone-r:' + model[ 1 ] + ';--rf-phone-b:' + model[ 2 ] + ';' + colorCss + '"><div class="rf-phone__body">'
				+ '<span class="rf-phone__btn rf-phone__btn--a" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--b" aria-hidden="true"></span><span class="rf-phone__btn rf-phone__btn--c" aria-hidden="true"></span>'
				+ '<div class="rf-phone__screen rf-ds__screen">' + screen + status + '<span class="rf-phone__cutout" aria-hidden="true"></span><span class="rf-phone__bar" aria-hidden="true"></span></div>'
				+ '<span class="rf-phone__home" aria-hidden="true"></span></div></div>';
		}
		#>
		<div class="{{ root }}">
			<div class="rf-ds__stage">
				<div class="rf-ds__device">{{{ device }}}</div>
				<div class="rf-fc" data-move-label="<?php echo esc_attr( $this->move_label() ); ?>"></div>
			</div>
		</div>
		<?php
	}
}
