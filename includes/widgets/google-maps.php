<?php
namespace Refraction;

use Refraction\Modules\DynamicTags\Module as TagsModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction google maps widget.
 *
 * Refraction widget that displays an embedded google map.
 *
 * @since 1.0.0
 */
class Widget_Google_Maps extends Widget_Base {

	/**
	 * Get widget name.
	 *
	 * Retrieve google maps widget name.
	 *
	 * @since 1.0.0
	 * @access public
	 *
	 * @return string Widget name.
	 */
	public function get_name() {
		return 'google_maps';
	}

	/**
	 * Get widget title.
	 *
	 * Retrieve google maps widget title.
	 *
	 * @since 1.0.0
	 * @access public
	 *
	 * @return string Widget title.
	 */
	public function get_title() {
		return esc_html__( 'Google Maps', 'refraction' );
	}

	/**
	 * Get widget icon.
	 *
	 * Retrieve google maps widget icon.
	 *
	 * @since 1.0.0
	 * @access public
	 *
	 * @return string Widget icon.
	 */
	public function get_icon() {
		return 'rficon-google-maps';
	}

	/**
	 * Get widget categories.
	 *
	 * Retrieve the list of categories the google maps widget belongs to.
	 *
	 * Used to determine where to display the widget in the editor.
	 *
	 * @since 2.0.0
	 * @access public
	 *
	 * @return array Widget categories.
	 */
	public function get_categories() {
		return [ 'basic' ];
	}

	/**
	 * Get widget keywords.
	 *
	 * Retrieve the list of keywords the widget belongs to.
	 *
	 * @since 2.1.0
	 * @access public
	 *
	 * @return array Widget keywords.
	 */
	public function get_keywords() {
		return [ 'google', 'map', 'embed', 'location' ];
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/**
	 * Get style dependencies.
	 *
	 * Retrieve the list of style dependencies the widget requires.
	 *
	 * @since 3.24.0
	 * @access public
	 *
	 * @return array Widget style dependencies.
	 */
	public function get_style_depends(): array {
		// The markers (0.182.0) are drawn like the Hotspot widget's.
		return [ 'widget-google_maps', 'widget-hotspot' ];
	}

	public function has_widget_inner_wrapper(): bool {
		return ! Plugin::$instance->experiments->is_feature_active( 'e_optimized_markup' );
	}

	/**
	 * Register google maps widget controls.
	 *
	 * Adds different input fields to allow the user to change and customize the widget settings.
	 *
	 * @since 3.1.0
	 * @access protected
	 */
	protected function register_controls() {
		$this->start_controls_section(
			'section_map',
			[
				'label' => esc_html__( 'Google Maps', 'refraction' ),
			]
		);

		if ( Plugin::$instance->editor->is_edit_mode() ) {
			$api_key = get_option( 'refraction_google_maps_api_key' );

			if ( ! $api_key ) {
				$this->add_control(
					'api_key_notification',
					[
						'type' => Controls_Manager::ALERT,
						'alert_type' => 'info',
						'content' => sprintf(
							/* translators: 1: Integration settings link open tag, 2: Create API key link open tag, 3: Link close tag. */
							esc_html__( 'Set your Google Maps API Key in Refraction\'s %1$sIntegrations Settings%3$s page. Create your key %2$shere.%3$s', 'refraction' ),
							'<a href="' . Settings::get_settings_tab_url( 'integrations' ) . '" target="_blank">',
							'<a href="https://developers.google.com/maps/documentation/embed/get-api-key" target="_blank">',
							'</a>'
						),
					]
				);
			}
		}

		$default_address = esc_html__( 'London Eye, London, United Kingdom', 'refraction' );
		$this->add_control(
			'address',
			[
				'label' => esc_html__( 'Location', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'dynamic' => [
					'active' => true,
					'categories' => [
						TagsModule::POST_META_CATEGORY,
					],
				],
				'ai' => [
					'active' => false,
				],
				'placeholder' => $default_address,
				'default' => $default_address,
				'label_block' => true,
			]
		);

		$this->add_control(
			'zoom',
			[
				'label' => esc_html__( 'Zoom', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'default' => [
					'size' => 10,
				],
				'range' => [
					'px' => [
						'min' => 1,
						'max' => 20,
					],
				],
				'separator' => 'before',
			]
		);

		$this->add_responsive_control(
			'height',
			[
				'label' => esc_html__( 'Height', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [
					'px' => [
						'min' => 40,
						'max' => 1440,
					],
				],
				'size_units' => [ 'px', 'em', 'rem', 'vh', 'custom' ],
				'selectors' => [
					'{{WRAPPER}} iframe' => 'height: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->end_controls_section();

		$this->register_marker_controls();

		$this->start_controls_section(
			'section_map_style',
			[
				'label' => esc_html__( 'Google Maps', 'refraction' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			]
		);

		$this->start_controls_tabs( 'map_filter' );

		$this->start_controls_tab( 'normal',
			[
				'label' => esc_html__( 'Normal', 'refraction' ),
			]
		);

		$this->add_group_control(
			Group_Control_Css_Filter::get_type(),
			[
				'name' => 'css_filters',
				'selector' => '{{WRAPPER}} iframe',
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab( 'hover',
			[
				'label' => esc_html__( 'Hover', 'refraction' ),
			]
		);

		$this->add_group_control(
			Group_Control_Css_Filter::get_type(),
			[
				'name' => 'css_filters_hover',
				'selector' => '{{WRAPPER}}:hover iframe',
			]
		);

		$this->add_control(
			'hover_transition',
			[
				'label' => esc_html__( 'Transition Duration', 'refraction' ) . ' (s)',
				'type' => Controls_Manager::SLIDER,
				'range' => [
					'px' => [
						'min' => 0,
						'max' => 3,
						'step' => 0.1,
					],
				],
				'selectors' => [
					'{{WRAPPER}} iframe' => 'transition-duration: {{SIZE}}s',
				],
			]
		);

		$this->end_controls_tab();

		$this->end_controls_tabs();

		$this->end_controls_section();

		$this->register_marker_style_controls();
	}

	/**
	 * Markers (0.182.0): points on the map at real addresses, each with a tooltip, drawn like the Hotspot widget's.
	 * An address is looked up when it is typed in the editor (OpenStreetMap, see modules/map-markers) and the point
	 * kept in the marker's Map Point, so the page never looks it up again. With markers the map shows them all (or
	 * the Location at the Zoom) and is not moved by the visitor, so the markers stay on their places.
	 */
	private function register_marker_controls() {
		$this->start_controls_section(
			'section_markers',
			[
				'label' => esc_html__( 'Markers', 'refraction' ),
			]
		);

		$repeater = new Repeater();

		$repeater->add_control(
			'label',
			[
				'label' => esc_html__( 'Name', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'A place', 'refraction' ),
				'label_block' => true,
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'address',
			[
				'label' => esc_html__( 'Address', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 2,
				'placeholder' => esc_html__( '86 Church Street', 'refraction' ),
				'description' => esc_html__( 'Found on the map as you type (OpenStreetMap). The map\'s Location is added when the address does not name a town.', 'refraction' ),
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'geo',
			[
				'label' => esc_html__( 'Map Point', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => '57.4799, -4.2278',
				'description' => esc_html__( 'Latitude, longitude: filled in from the address. Type it, or drag the marker on the map in Edit Mode, to put it somewhere else.', 'refraction' ),
				'label_block' => true,
				'ai' => [ 'active' => false ],
			]
		);

		$repeater->add_control(
			'geo_for',
			[
				'type' => Controls_Manager::HIDDEN,
			]
		);

		$repeater->add_control(
			'marker_text',
			[
				'label' => esc_html__( 'Marker Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => esc_html__( 'Its number', 'refraction' ),
				'description' => esc_html__( 'Empty: the marker\'s number in the list.', 'refraction' ),
			]
		);

		$repeater->add_control(
			'tooltip',
			[
				'label' => esc_html__( 'More Text', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'rows' => 3,
				'description' => esc_html__( 'Shown in the tooltip under the name and address (opening times, a phone number...).', 'refraction' ),
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'link',
			[
				'label' => esc_html__( 'Link', 'refraction' ),
				'type' => Controls_Manager::URL,
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'link_text',
			[
				'label' => esc_html__( 'Link Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Learn more', 'refraction' ),
				'condition' => [ 'link[url]!' => '' ],
			]
		);

		$repeater->add_control(
			'side',
			[
				'label' => esc_html__( 'Tooltip Side', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'top',
				'options' => [
					'top' => esc_html__( 'Top', 'refraction' ),
					'bottom' => esc_html__( 'Bottom', 'refraction' ),
					'left' => esc_html__( 'Left', 'refraction' ),
					'right' => esc_html__( 'Right', 'refraction' ),
				],
			]
		);

		$this->add_control(
			'markers',
			[
				'label' => esc_html__( 'Markers', 'refraction' ),
				'type' => Controls_Manager::REPEATER,
				'fields' => $repeater->get_controls(),
				'default' => [],
				'title_field' => '{{{ label }}}',
				'prevent_empty' => false,
			]
		);

		$this->add_control(
			'markers_view',
			[
				'label' => esc_html__( 'Map Shows', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'fit',
				'options' => [
					'fit' => esc_html__( 'All the markers', 'refraction' ),
					'location' => esc_html__( 'The Location, at the Zoom', 'refraction' ),
				],
				'description' => esc_html__( 'With markers the map stays still, so they keep to their places; it fits each screen size.', 'refraction' ),
				'separator' => 'before',
			]
		);

		$this->add_control(
			'markers_max_zoom',
			[
				'label' => esc_html__( 'Closest Zoom', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'default' => [ 'size' => 16 ],
				'range' => [ 'px' => [ 'min' => 3, 'max' => 20 ] ],
				'description' => esc_html__( 'How close the map may come when it fits the markers (one marker, or markers close together).', 'refraction' ),
				'condition' => [ 'markers_view' => 'fit' ],
			]
		);

		$this->add_control(
			'markers_trigger',
			[
				'label' => esc_html__( 'Tooltip Trigger', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'click',
				'options' => [
					'click' => esc_html__( 'Click', 'refraction' ),
					'hover' => esc_html__( 'Hover and focus', 'refraction' ),
					'always' => esc_html__( 'Always visible', 'refraction' ),
				],
			]
		);

		$this->add_control(
			'markers_show_address',
			[
				'label' => esc_html__( 'Address In The Tooltip', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'return_value' => 'yes',
			]
		);

		$this->add_control(
			'markers_pulse',
			[
				'label' => esc_html__( 'Pulse Animation', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'return_value' => 'yes',
				'description' => esc_html__( 'Turned off for visitors who prefer reduced motion.', 'refraction' ),
			]
		);

		$this->add_control(
			'address_geo',
			[
				'type' => Controls_Manager::HIDDEN,
			]
		);

		$this->add_control(
			'address_geo_for',
			[
				'type' => Controls_Manager::HIDDEN,
			]
		);

		$this->end_controls_section();
	}

	private function register_marker_style_controls() {
		$this->start_controls_section(
			'section_markers_style',
			[
				'label' => esc_html__( 'Markers', 'refraction' ),
				'tab' => Controls_Manager::TAB_STYLE,
			]
		);

		$this->add_responsive_control(
			'marker_size',
			[
				'label' => esc_html__( 'Size', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 16, 'max' => 80 ] ],
				'default' => [ 'size' => 32, 'unit' => 'px' ],
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__marker' => 'width: {{SIZE}}{{UNIT}}; height: {{SIZE}}{{UNIT}};' ],
			]
		);

		$this->add_control(
			'marker_color',
			[
				'label' => esc_html__( 'Text Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__marker' => 'color: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'marker_bg',
			[
				'label' => esc_html__( 'Background', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'default' => '#0f766e',
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot' => '--refraction-hs-bg: {{VALUE}};' ],
			]
		);

		$this->add_control(
			'tooltip_style_heading',
			[
				'label' => esc_html__( 'Tooltip', 'refraction' ),
				'type' => Controls_Manager::HEADING,
				'separator' => 'before',
			]
		);

		$this->add_responsive_control(
			'tooltip_width',
			[
				'label' => esc_html__( 'Width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 100, 'max' => 500 ] ],
				'default' => [ 'size' => 220, 'unit' => 'px' ],
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__tip' => 'width: {{SIZE}}{{UNIT}};' ],
			]
		);

		$this->add_control(
			'tip_text_color',
			[
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__tip' => 'color: {{VALUE}};' ],
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => 'tip_name_typography',
				'label' => esc_html__( 'Name Typography', 'refraction' ),
				'selector' => '{{WRAPPER}} .rf-gmap__name',
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => 'tip_text_typography',
				'label' => esc_html__( 'Text Typography', 'refraction' ),
				'selector' => '{{WRAPPER}} .refraction-hotspot__tip',
			]
		);

		$this->add_control(
			'tip_bg',
			[
				'label' => esc_html__( 'Background', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__tip' => 'background-color: {{VALUE}};' ],
			]
		);

		$this->add_responsive_control(
			'tip_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em' ],
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__tip' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			]
		);

		$this->end_controls_section();
	}

	/** "57.4799, -4.2278" as [ lat, lng ], or null. */
	public static function point_of( $text ): ?array {
		if ( ! is_string( $text ) || ! preg_match( '/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/', $text, $m ) ) {
			return null;
		}

		$lat = (float) $m[1];
		$lng = (float) $m[2];

		return abs( $lat ) <= 85 && abs( $lng ) <= 180 ? [ $lat, $lng ] : null;
	}

	/** Web Mercator at zoom 0 (a 256 px world): [ x, y ]. */
	private static function world( array $point ): array {
		$sin = sin( deg2rad( $point[0] ) );

		return [ ( $point[1] + 180 ) / 360 * 256, ( 0.5 - log( ( 1 + $sin ) / ( 1 - $sin ) ) / ( 4 * M_PI ) ) * 256 ];
	}

	/**
	 * The centre and zoom that show every point in a box (the same sums as map-markers.js, which works them out again
	 * for the box's real size): [ lat, lng, zoom ].
	 */
	public static function fit( array $points, float $width, float $height, int $max_zoom ): array {
		$xy = array_map( [ self::class, 'world' ], $points );
		$xs = array_column( $xy, 0 );
		$ys = array_column( $xy, 1 );
		$span_x = max( $xs ) - min( $xs );
		$span_y = max( $ys ) - min( $ys );
		$room_x = max( 40, $width - 120 );
		$room_y = max( 40, $height - 120 );
		$zoom = $max_zoom;

		if ( $span_x > 0 || $span_y > 0 ) {
			$fit = log( min( $span_x > 0 ? $room_x / $span_x : INF, $span_y > 0 ? $room_y / $span_y : INF ), 2 );
			$zoom = (int) max( 1, min( $max_zoom, floor( $fit ) ) );
		}

		$cx = ( max( $xs ) + min( $xs ) ) / 2;
		$cy = ( max( $ys ) + min( $ys ) ) / 2;
		$lng = $cx / 256 * 360 - 180;
		$lat = rad2deg( atan( sinh( M_PI * ( 1 - 2 * $cy / 256 ) ) ) );

		return [ round( $lat, 6 ), round( $lng, 6 ), $zoom ];
	}

	/** The embed's address for a centre and zoom (no pin of Google's own, so only the markers show). */
	public static function view_url( float $lat, float $lng, int $zoom ): string {
		$api_key = get_option( 'refraction_google_maps_api_key' );

		if ( $api_key ) {
			return 'https://www.google.com/maps/embed/v1/view?key=' . rawurlencode( $api_key ) . '&center=' . $lat . ',' . $lng . '&zoom=' . $zoom;
		}

		return 'https://maps.google.com/maps?ll=' . $lat . ',' . $lng . '&z=' . $zoom . '&t=m&output=embed';
	}

	/**
	 * Render google maps widget output on the frontend.
	 *
	 * Written in PHP and used to generate the final HTML.
	 *
	 * @since 1.0.0
	 * @access protected
	 */
	protected function render() {
		$settings = $this->get_settings_for_display();
		$markers = array_values( array_filter( (array) ( $settings['markers'] ?? [] ), 'is_array' ) );

		if ( $markers ) {
			$this->render_with_markers( $settings, $markers );
			return;
		}

		if ( empty( $settings['address'] ) ) {
			return;
		}

		if ( 0 === absint( $settings['zoom']['size'] ) ) {
			$settings['zoom']['size'] = 10;
		}

		$api_key = esc_html( get_option( 'refraction_google_maps_api_key' ) );

		$params = [
			rawurlencode( $settings['address'] ),
			absint( $settings['zoom']['size'] ),
		];

		if ( $api_key ) {
			$params[] = $api_key;

			$url = 'https://www.google.com/maps/embed/v1/place?key=%3$s&q=%1$s&amp;zoom=%2$d';
		} else {
			$url = 'https://maps.google.com/maps?q=%1$s&amp;t=m&amp;z=%2$d&amp;output=embed&amp;iwloc=near';
		}

		?>
		<div class="refraction-custom-embed">
			<iframe loading="lazy"
					src="<?php echo esc_url( vsprintf( $url, $params ) ); ?>"
					title="<?php echo esc_attr( $settings['address'] ); ?>"
					aria-label="<?php echo esc_attr( $settings['address'] ); ?>"
			></iframe>
		</div>
		<?php
	}

	/**
	 * The map with its markers (0.182.0): the map (Google's embed, centred and zoomed to show them, without Google's
	 * own pin) under a layer that holds the markers, drawn as the Hotspot widget's, each at its Map Point. The layer
	 * keeps the map from being moved; map-markers.js works the view out again for the box's real size and places the
	 * markers (Edit Mode: looks addresses up and lets markers be dragged).
	 *
	 * @param array $settings Settings.
	 * @param array $markers  The markers.
	 */
	private function render_with_markers( array $settings, array $markers ) {
		$points = [];
		$data = [];

		foreach ( $markers as $index => $marker ) {
			$point = self::point_of( $marker['geo'] ?? '' );

			if ( $point ) {
				$points[] = $point;
			}

			$data[] = $point;
		}

		$center = self::point_of( $settings['address_geo'] ?? '' );
		$location = 'location' === ( $settings['markers_view'] ?? 'fit' ) && $center;
		$max_zoom = max( 3, min( 20, absint( $settings['markers_max_zoom']['size'] ?? 16 ) ) );
		$zoom = max( 1, min( 20, absint( $settings['zoom']['size'] ?? 10 ) ) );
		$height = 'px' === ( $settings['height']['unit'] ?? 'px' ) && ! empty( $settings['height']['size'] ) ? (float) $settings['height']['size'] : 300;

		if ( $location ) {
			$view = [ $center[0], $center[1], $zoom ];
		} elseif ( $points ) {
			$view = self::fit( $points, 1000, $height, $max_zoom );
		} elseif ( $center ) {
			$view = [ $center[0], $center[1], $zoom ];
		} else {
			$view = null;
		}

		if ( $view ) {
			$src = self::view_url( $view[0], $view[1], $view[2] );
		} else {
			$src = 'https://maps.google.com/maps?q=' . rawurlencode( (string) ( $settings['address'] ?? '' ) ) . '&t=m&z=' . $zoom . '&output=embed';
		}

		$trigger = in_array( $settings['markers_trigger'] ?? 'click', [ 'click', 'hover', 'always' ], true ) ? $settings['markers_trigger'] : 'click';
		$config = [
			'view' => $location ? 'location' : 'fit',
			'center' => $center,
			'zoom' => $zoom,
			'maxZoom' => $max_zoom,
			// Already in the map's address when it is used (Google's embed needs it there).
			'apiKey' => (string) get_option( 'refraction_google_maps_api_key' ),
		];
		$title = (string) ( $settings['address'] ?? '' );
		$is_edit = Plugin::$instance->editor->is_edit_mode();
		$layer_classes = [ 'refraction-hotspot', 'refraction-hotspot--' . $trigger, 'rf-gmap__layer' ];

		if ( 'yes' === ( $settings['markers_pulse'] ?? 'yes' ) ) {
			$layer_classes[] = 'refraction-hotspot--pulse';
		}
		?>
		<div class="refraction-custom-embed rf-gmap" data-rf-gmap="<?php echo esc_attr( wp_json_encode( $config ) ); ?>">
			<iframe loading="lazy" src="<?php echo esc_url( $src ); ?>" title="<?php echo esc_attr( $title ); ?>" aria-hidden="true" tabindex="-1"></iframe>
			<div class="<?php echo esc_attr( implode( ' ', $layer_classes ) ); ?>" data-trigger="<?php echo esc_attr( $trigger ); ?>" role="group" aria-label="<?php echo esc_attr( $title ? $title : __( 'Map', 'refraction' ) ); ?>">
				<?php foreach ( $markers as $index => $marker ) :
					$point = $data[ $index ];
					$tip_id = 'rf-gmap-' . $this->get_id() . '-' . $index;
					$side = in_array( $marker['side'] ?? '', [ 'top', 'bottom', 'left', 'right' ], true ) ? $marker['side'] : 'top';
					$text = (string) ( $marker['marker_text'] ?? '' );
					$text = '' === trim( $text ) ? (string) ( $index + 1 ) : $text;
					$name = (string) ( $marker['label'] ?? '' );
					$address = (string) ( $marker['address'] ?? '' );
					$link_key = 'marker_link_' . $index;

					if ( ! empty( $marker['link']['url'] ) ) {
						$this->add_link_attributes( $link_key, $marker['link'] );
					}

					$classes = [ 'refraction-hotspot__point', 'refraction-hotspot__point--' . $side, 'refraction-repeater-item-' . ( $marker['_id'] ?? $index ) ];

					if ( ! $point ) {
						$classes[] = 'is-unplaced';
					}
					?>
					<div class="<?php echo esc_attr( implode( ' ', $classes ) ); ?>"<?php echo $point ? ' data-lat="' . esc_attr( $point[0] ) . '" data-lng="' . esc_attr( $point[1] ) . '"' : ''; ?>>
						<button type="button" class="refraction-hotspot__marker" aria-label="<?php echo esc_attr( $name ? $name : $address ); ?>" aria-expanded="<?php echo 'always' === $trigger ? 'true' : 'false'; ?>" aria-controls="<?php echo esc_attr( $tip_id ); ?>">
							<span class="refraction-hotspot__marker-text" aria-hidden="true"><?php echo esc_html( $text ); ?></span>
						</button>
						<div class="refraction-hotspot__tip" id="<?php echo esc_attr( $tip_id ); ?>" role="tooltip"<?php echo 'always' === $trigger ? '' : ' hidden'; ?>>
							<?php if ( '' !== trim( $name ) ) : ?>
								<div class="rf-gmap__name"><?php echo esc_html( $name ); ?></div>
							<?php endif; ?>
							<?php if ( 'yes' === ( $settings['markers_show_address'] ?? 'yes' ) && '' !== trim( $address ) ) : ?>
								<div class="rf-gmap__address"><?php echo wp_kses_post( nl2br( esc_html( $address ) ) ); ?></div>
							<?php endif; ?>
							<?php if ( ! Utils::is_empty( $marker['tooltip'] ?? '' ) ) : ?>
								<div class="refraction-hotspot__tip-text"><?php echo wp_kses_post( nl2br( esc_html( $marker['tooltip'] ) ) ); ?></div>
							<?php endif; ?>
							<?php if ( ! empty( $marker['link']['url'] ) && ! Utils::is_empty( $marker['link_text'] ?? '' ) ) : ?>
								<a class="refraction-hotspot__tip-link" <?php $this->print_render_attribute_string( $link_key ); ?>><?php echo esc_html( $marker['link_text'] ); ?></a>
							<?php endif; ?>
						</div>
					</div>
				<?php endforeach; ?>
			</div>
			<?php if ( $is_edit ) : ?>
				<div class="rf-gmap__status" aria-live="polite" hidden></div>
			<?php endif; ?>
		</div>
		<?php
	}

	/**
	 * Render google maps widget output in the editor.
	 *
	 * Written as a Backbone JavaScript template and used to generate the live preview.
	 *
	 * @since 2.9.0
	 * @access protected
	 */
	protected function content_template() {}

	public function render_markdown(): string {
		$settings = $this->get_settings_for_display();
		$address = Utils::html_to_plain_text( $settings['address'] ?? '' );
		if ( empty( $address ) ) {
			return '';
		}
		return '[Map: ' . $address . '](https://maps.google.com/maps?q=' . rawurlencode( $address ) . ')';
	}
}
