<?php
namespace Refraction\Modules\ProWidgets\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Image_Size;
use Refraction\Group_Control_Typography;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\ProWidgets\Module as ProWidgets;
use Refraction\Repeater;
use Refraction\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * An image with markers at chosen positions; each marker opens a tooltip (click, hover or always shown).
 *
 * 0.182.0: a nested widget. Each marker has its own container (a Container with all its settings), shown in its
 * tooltip instead of the text when the item's "Container Instead Of Text" is on (`tip_container`). Every item keeps
 * a slot (`.refraction-hotspot__slot`) in the tooltip so the editor can place its container; a text tooltip hides it.
 * Markers are dragged into place in Edit Mode (assets/js/frontend/handlers/hotspot.js saves Horizontal / Vertical
 * Position for the screen size shown). Hotspots saved before 0.182.0 have no containers: the constructor adds an
 * empty one for each item, so the items and containers stay one to one.
 */
class Hotspot extends Widget_Nested_Base {

	/** How many items the widget starts with (the repeater's default). */
	const DEFAULT_ITEMS = 2;

	public function get_name() {
		return 'refraction-hotspot';
	}

	public function get_title() {
		return esc_html__( 'Hotspot', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-hotspot';
	}

	public function get_keywords() {
		return [ 'hotspot', 'image', 'tooltip', 'marker', 'pin', 'annotation', 'map' ];
	}

	public function get_style_depends(): array {
		return [ 'widget-hotspot' ];
	}

	public function get_categories() {
		return [ ProWidgets::CATEGORY ];
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/**
	 * A Hotspot saved before it held containers gets an empty one for each item that has none (its id made up, kept
	 * once the page is saved again), so the editor pairs every item with its container.
	 *
	 * @param array      $data Element data.
	 * @param array|null $args Element default arguments.
	 */
	public function __construct( $data = [], $args = null ) {
		if ( ! empty( $data ) && is_array( $data ) ) {
			$items = isset( $data['settings']['hotspots'] ) && is_array( $data['settings']['hotspots'] ) ? count( $data['settings']['hotspots'] ) : self::DEFAULT_ITEMS;
			$data['elements'] = isset( $data['elements'] ) && is_array( $data['elements'] ) ? array_values( $data['elements'] ) : [];

			for ( $index = count( $data['elements'] ); $index < $items; $index++ ) {
				$data['elements'][] = array_merge( self::tip_container( $index + 1 ), [
					'id' => Utils::generate_random_string(),
					'isLocked' => true,
				] );
			}
		}

		parent::__construct( $data, $args );
	}

	/** A marker's container: plain and empty, ready for widgets and for the person's own look. */
	private static function tip_container( int $index ): array {
		return [
			'elType' => 'container',
			'settings' => [
				/* translators: %d: Hotspot index. */
				'_title' => sprintf( __( 'Hotspot #%d', 'refraction' ), $index ),
				'content_width' => 'full',
				'flex_gap' => [ 'unit' => 'px', 'size' => 8, 'column' => '8', 'row' => '8', 'isLinked' => true ],
			],
			'elements' => [],
		];
	}

	protected function get_default_children_elements() {
		return array_map( [ self::class, 'tip_container' ], range( 1, self::DEFAULT_ITEMS ) );
	}

	protected function get_default_repeater_title_setting_key() {
		return 'label';
	}

	protected function get_default_children_title() {
		/* translators: %d: Hotspot index. */
		return esc_html__( 'Hotspot #%d', 'refraction' );
	}

	/** Each item's container goes into its tooltip's slot. */
	protected function get_default_children_container_placeholder_selector() {
		return '.refraction-hotspot__slot';
	}

	/** A new marker's container starts as plain. */
	protected function new_items_like_defaults(): bool {
		return true;
	}

	/* ------------------------------------------------- helpers (as Pro_Widget) */

	private function content_section( string $id, string $label ): void {
		$this->start_controls_section( $id, [ 'label' => $label, 'tab' => Controls_Manager::TAB_CONTENT ] );
	}

	private function style_section( string $id, string $label ): void {
		$this->start_controls_section( $id, [ 'label' => $label, 'tab' => Controls_Manager::TAB_STYLE ] );
	}

	private function end_section(): void {
		$this->end_controls_section();
	}

	protected function register_controls() {
		$this->content_section( 'section_image', esc_html__( 'Image', 'refraction' ) );

		$this->add_control(
			'image',
			[
				'label' => esc_html__( 'Image', 'refraction' ),
				'type' => Controls_Manager::MEDIA,
				'default' => [ 'url' => Utils::get_placeholder_image_src() ],
				'dynamic' => [ 'active' => true ],
			]
		);

		$this->add_group_control(
			Group_Control_Image_Size::get_type(),
			[
				'name' => 'image',
				'default' => 'large',
			]
		);

		$this->add_control(
			'trigger',
			[
				'label' => esc_html__( 'Tooltip Trigger', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => 'click',
				'options' => [
					'click' => esc_html__( 'Click', 'refraction' ),
					'hover' => esc_html__( 'Hover and focus', 'refraction' ),
					'always' => esc_html__( 'Always visible', 'refraction' ),
				],
				'frontend_available' => true,
			]
		);

		$this->add_control(
			'pulse',
			[
				'label' => esc_html__( 'Pulse Animation', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'default' => 'yes',
				'return_value' => 'yes',
				'description' => esc_html__( 'Turned off for visitors who prefer reduced motion.', 'refraction' ),
			]
		);

		$this->end_section();

		$this->content_section( 'section_hotspots', esc_html__( 'Hotspots', 'refraction' ) );

		$repeater = new Repeater();

		$repeater->add_control(
			'label',
			[
				'label' => esc_html__( 'Name', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Hotspot', 'refraction' ),
				'description' => esc_html__( 'Read by screen readers as the name of the marker.', 'refraction' ),
				'label_block' => true,
				'dynamic' => [ 'active' => true ],
			]
		);

		$repeater->add_control(
			'marker_text',
			[
				'label' => esc_html__( 'Marker Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => '+',
			]
		);

		$repeater->add_control(
			'tip_container',
			[
				'label' => esc_html__( 'Container Instead Of Text', 'refraction' ),
				'type' => Controls_Manager::SWITCHER,
				'return_value' => 'yes',
				'description' => esc_html__( 'The tooltip shows this marker\'s own container: add any widgets to it and style it like a Container (click the marker in Edit Mode to open it).', 'refraction' ),
			]
		);

		$repeater->add_control(
			'tooltip',
			[
				'label' => esc_html__( 'Tooltip Text', 'refraction' ),
				'type' => Controls_Manager::TEXTAREA,
				'default' => esc_html__( 'Describe this part of the image.', 'refraction' ),
				'rows' => 4,
				'dynamic' => [ 'active' => true ],
				'condition' => [ 'tip_container!' => 'yes' ],
			]
		);

		$repeater->add_control(
			'link',
			[
				'label' => esc_html__( 'Link', 'refraction' ),
				'type' => Controls_Manager::URL,
				'dynamic' => [ 'active' => true ],
				'condition' => [ 'tip_container!' => 'yes' ],
			]
		);

		$repeater->add_control(
			'link_text',
			[
				'label' => esc_html__( 'Link Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => esc_html__( 'Learn more', 'refraction' ),
				'condition' => [
					'link[url]!' => '',
					'tip_container!' => 'yes',
				],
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

		$repeater->add_responsive_control(
			'x',
			[
				'label' => esc_html__( 'Horizontal Position (%)', 'refraction' ),
				'description' => esc_html__( 'Or drag the marker on the image in Edit Mode.', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ '%' ],
				'range' => [ '%' => [ 'min' => 0, 'max' => 100, 'step' => 0.5 ] ],
				'default' => [ 'size' => 50, 'unit' => '%' ],
				'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => 'left: {{SIZE}}%;' ],
			]
		);

		$repeater->add_responsive_control(
			'y',
			[
				'label' => esc_html__( 'Vertical Position (%)', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ '%' ],
				'range' => [ '%' => [ 'min' => 0, 'max' => 100, 'step' => 0.5 ] ],
				'default' => [ 'size' => 50, 'unit' => '%' ],
				'selectors' => [ '{{WRAPPER}} {{CURRENT_ITEM}}' => 'top: {{SIZE}}%;' ],
			]
		);

		$this->add_control(
			'hotspots',
			[
				'label' => esc_html__( 'Items', 'refraction' ),
				'type' => Controls_Manager::REPEATER,
				'fields' => $repeater->get_controls(),
				'default' => [
					[ 'label' => 'First point', 'marker_text' => '1', 'tooltip' => 'The first point of interest.', 'x' => [ 'size' => 30, 'unit' => '%' ], 'y' => [ 'size' => 40, 'unit' => '%' ] ],
					[ 'label' => 'Second point', 'marker_text' => '2', 'tooltip' => 'The second point of interest.', 'x' => [ 'size' => 65, 'unit' => '%' ], 'y' => [ 'size' => 60, 'unit' => '%' ] ],
				],
				'title_field' => '{{{ label }}}',
			]
		);

		$this->end_section();

		// The widget's box is the picture's box: the markers' places are a share of it, so they stay on the same spots.
		$box = '{{WRAPPER}} .refraction-hotspot';
		$img = '{{WRAPPER}} .refraction-hotspot__image img';

		$this->style_section( 'section_picture_style', esc_html__( 'Image', 'refraction' ) );

		foreach ( [
			'image_width' => [ esc_html__( 'Width', 'refraction' ), 'width', $box, [ '%', 'px', 'em', 'rem', 'vw', 'custom' ] ],
			'image_max_width' => [ esc_html__( 'Max Width', 'refraction' ), 'max-width', $box, [ '%', 'px', 'em', 'rem', 'vw', 'custom' ] ],
			'image_height' => [ esc_html__( 'Height', 'refraction' ), 'height', $img, [ 'px', 'vh', 'em', 'rem', 'custom' ] ],
		] as $id => [ $label, $property, $selector, $units ] ) {
			$this->add_responsive_control(
				$id,
				[
					'label' => $label,
					'type' => Controls_Manager::SLIDER,
					'size_units' => $units,
					'default' => [ 'unit' => $units[0] ],
					'range' => [
						'%' => [ 'min' => 1, 'max' => 100 ],
						'px' => [ 'min' => 50, 'max' => 1600 ],
						'vw' => [ 'min' => 1, 'max' => 100 ],
						'vh' => [ 'min' => 1, 'max' => 100 ],
					],
					'selectors' => [ $selector => $property . ': {{SIZE}}{{UNIT}};' ],
				]
			);
		}

		$this->add_responsive_control(
			'image_fit',
			[
				'label' => esc_html__( 'Object Fit', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'Default', 'refraction' ),
					'cover' => esc_html__( 'Cover', 'refraction' ),
					'contain' => esc_html__( 'Contain', 'refraction' ),
					'fill' => esc_html__( 'Fill', 'refraction' ),
					'scale-down' => esc_html__( 'Scale Down', 'refraction' ),
				],
				'description' => esc_html__( 'How the image fills a height of your own. Default: Cover, so it is never stretched. Check the markers after changing the height: parts of the image may be cut off.', 'refraction' ),
				'selectors' => [ $img => 'object-fit: {{VALUE}};' ],
			]
		);

		$this->add_responsive_control(
			'image_position',
			[
				'label' => esc_html__( 'Object Position', 'refraction' ),
				'type' => Controls_Manager::SELECT,
				'default' => '',
				'options' => [
					'' => esc_html__( 'Default', 'refraction' ),
					'center center' => esc_html__( 'Center Center', 'refraction' ),
					'center left' => esc_html__( 'Center Left', 'refraction' ),
					'center right' => esc_html__( 'Center Right', 'refraction' ),
					'top center' => esc_html__( 'Top Center', 'refraction' ),
					'top left' => esc_html__( 'Top Left', 'refraction' ),
					'top right' => esc_html__( 'Top Right', 'refraction' ),
					'bottom center' => esc_html__( 'Bottom Center', 'refraction' ),
					'bottom left' => esc_html__( 'Bottom Left', 'refraction' ),
					'bottom right' => esc_html__( 'Bottom Right', 'refraction' ),
				],
				'selectors' => [ $img => 'object-position: {{VALUE}};' ],
			]
		);

		$this->add_responsive_control(
			'image_align',
			[
				'label' => esc_html__( 'Alignment', 'refraction' ),
				'type' => Controls_Manager::CHOOSE,
				'options' => [
					'left' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
					'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
					'right' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				],
				'description' => esc_html__( 'Where an image narrower than the widget sits.', 'refraction' ),
				'selectors_dictionary' => [
					'left' => 'margin-left: 0; margin-right: auto;',
					'center' => 'margin-left: auto; margin-right: auto;',
					'right' => 'margin-left: auto; margin-right: 0;',
				],
				'selectors' => [ $box => '{{VALUE}}' ],
			]
		);

		$this->end_section();

		$this->style_section( 'section_marker_style', esc_html__( 'Marker', 'refraction' ) );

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

		$this->end_section();

		$this->style_section( 'section_tooltip_style', esc_html__( 'Tooltip', 'refraction' ) );

		$this->add_responsive_control(
			'tooltip_width',
			[
				'label' => esc_html__( 'Width', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 100, 'max' => 600 ] ],
				'default' => [ 'size' => 220, 'unit' => 'px' ],
				'selectors' => [ '{{WRAPPER}} .refraction-hotspot__tip' => 'width: {{SIZE}}{{UNIT}};' ],
			]
		);

		$text_tip = '{{WRAPPER}} .refraction-hotspot__tip:not(.refraction-hotspot__tip--box)';

		$this->add_control(
			'tip_text_color',
			[
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $text_tip => 'color: {{VALUE}};' ],
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => 'tip_text_typography',
				'selector' => $text_tip,
			]
		);

		$this->add_control(
			'tip_bg',
			[
				'label' => esc_html__( 'Background', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $text_tip => 'background-color: {{VALUE}};' ],
			]
		);
		$this->add_responsive_control(
			'tip_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em' ],
				'description' => esc_html__( 'Color, typography, background and padding are for text tooltips: a container tooltip has its own (Advanced and Style of its container).', 'refraction' ),
				'selectors' => [ $text_tip => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
			]
		);

		$this->end_section();
	}

	/** Whether the item shows its container instead of the text. */
	private static function uses_container( array $spot ): bool {
		return 'yes' === ( $spot['tip_container'] ?? '' );
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$hotspots = array_values( (array) ( $settings['hotspots'] ?? [] ) );
		$children = $this->get_children();

		if ( empty( $settings['image']['url'] ) && empty( $settings['image']['id'] ) ) {
			if ( \Refraction\Plugin::$instance->editor->is_edit_mode() ) {
				echo '<div class="refraction-pro-hint">' . esc_html__( 'Choose an image.', 'refraction' ) . '</div>';
			}
			return;
		}

		$trigger = $settings['trigger'] ?? 'click';
		$this->add_render_attribute( 'wrapper', [
			'class' => array_filter( [ 'refraction-hotspot', 'refraction-hotspot--' . $trigger, 'yes' === $settings['pulse'] ? 'refraction-hotspot--pulse' : '' ] ),
			'data-trigger' => $trigger,
		] );
		?>
		<div <?php $this->print_render_attribute_string( 'wrapper' ); ?>>
			<div class="refraction-hotspot__image"><?php Group_Control_Image_Size::print_attachment_image_html( $settings, 'image' ); ?></div>
			<?php foreach ( $hotspots as $index => $spot ) : ?>
				<?php
				$tip_id = 'refraction-hs-' . $this->get_id() . '-' . $index;
				$key = 'spot_' . $index;
				$side = in_array( $spot['side'] ?? '', [ 'top', 'bottom', 'left', 'right' ], true ) ? $spot['side'] : 'top';
				$boxed = self::uses_container( $spot );
				$this->add_render_attribute( $key, 'class', [ 'refraction-hotspot__point', 'refraction-hotspot__point--' . $side, 'refraction-repeater-item-' . ( $spot['_id'] ?? $index ) ], true );
				$link_key = 'spot_link_' . $index;
				if ( ! $boxed && ! empty( $spot['link']['url'] ) ) {
					$this->add_link_attributes( $link_key, $spot['link'] );
				}
				?>
				<div <?php $this->print_render_attribute_string( $key ); ?>>
					<button type="button" class="refraction-hotspot__marker" aria-label="<?php echo esc_attr( $spot['label'] ?? '' ); ?>" aria-expanded="<?php echo 'always' === $trigger ? 'true' : 'false'; ?>" aria-controls="<?php echo esc_attr( $tip_id ); ?>">
						<span class="refraction-hotspot__marker-text" aria-hidden="true"><?php echo esc_html( $spot['marker_text'] ?? '' ); ?></span>
					</button>
					<div class="refraction-hotspot__tip<?php echo $boxed ? ' refraction-hotspot__tip--box' : ''; ?>" id="<?php echo esc_attr( $tip_id ); ?>" role="<?php echo $boxed ? 'dialog' : 'tooltip'; ?>"<?php echo 'always' === $trigger ? '' : ' hidden'; ?>>
						<?php if ( $boxed ) : ?>
							<div class="refraction-hotspot__slot"><?php
							if ( ! empty( $children[ $index ] ) ) {
								$children[ $index ]->print_element();
							}
							?></div>
						<?php else : ?>
							<?php if ( ! Utils::is_empty( $spot['tooltip'] ?? '' ) ) : ?>
								<div class="refraction-hotspot__tip-text"><?php echo wp_kses_post( nl2br( esc_html( $spot['tooltip'] ) ) ); ?></div>
							<?php endif; ?>
							<?php if ( ! empty( $spot['link']['url'] ) && ! Utils::is_empty( $spot['link_text'] ?? '' ) ) : ?>
								<a class="refraction-hotspot__tip-link" <?php $this->print_render_attribute_string( $link_key ); ?>><?php echo esc_html( $spot['link_text'] ); ?></a>
							<?php endif; ?>
						<?php endif; ?>
					</div>
				</div>
			<?php endforeach; ?>
		</div>
		<?php
	}

	/**
	 * The editor's preview: the same markup, every item with a slot for its container (hidden in a text tooltip).
	 */
	protected function content_template() {
		?>
		<#
		if ( ! settings.image || ( ! settings.image.url && ! settings.image.id ) ) { #>
			<div class="refraction-pro-hint"><?php echo esc_html__( 'Choose an image.', 'refraction' ); ?></div>
		<# } else {
		const imageUrl = refraction.imagesManager.getImageUrl( {
			id: settings.image.id,
			url: settings.image.url,
			size: settings.image_size,
			dimension: settings.image_custom_dimension,
			model: view.getEditModel(),
		} ) || settings.image.url;
		const trigger = [ 'click', 'hover', 'always' ].includes( settings.trigger ) ? settings.trigger : 'click';
		const pulse = 'yes' === settings.pulse ? ' refraction-hotspot--pulse' : '';
		const esc = ( text ) => _.escape( text || '' );
		#>
		<div class="refraction-hotspot refraction-hotspot--{{ trigger }}{{ pulse }}" data-trigger="{{ trigger }}">
			<div class="refraction-hotspot__image"><img src="{{ imageUrl }}" alt=""></div>
			<# _.each( settings.hotspots || [], ( spot, index ) => {
				const side = [ 'top', 'bottom', 'left', 'right' ].includes( spot.side ) ? spot.side : 'top';
				const boxed = 'yes' === spot.tip_container;
				const tipId = 'refraction-hs-' + view.getID() + '-' + index;
				const url = spot.link && spot.link.url ? spot.link.url : '';
			#>
				<div class="refraction-hotspot__point refraction-hotspot__point--{{ side }} refraction-repeater-item-{{ spot._id }}">
					<button type="button" class="refraction-hotspot__marker" aria-label="{{ spot.label }}" aria-expanded="{{ 'always' === trigger ? 'true' : 'false' }}" aria-controls="{{ tipId }}">
						<span class="refraction-hotspot__marker-text" aria-hidden="true">{{ spot.marker_text }}</span>
					</button>
					<div class="refraction-hotspot__tip{{ boxed ? ' refraction-hotspot__tip--box' : '' }}" id="{{ tipId }}" role="{{ boxed ? 'dialog' : 'tooltip' }}" {{ 'always' === trigger ? '' : 'hidden' }}>
						<# if ( ! boxed && spot.tooltip ) { #>
							<div class="refraction-hotspot__tip-text">{{{ esc( spot.tooltip ).replace( /\n/g, '<br>' ) }}}</div>
						<# } #>
						<# if ( ! boxed && url && spot.link_text ) { #>
							<a class="refraction-hotspot__tip-link" href="{{ url }}">{{ spot.link_text }}</a>
						<# } #>
						<div class="refraction-hotspot__slot"></div>
					</div>
				</div>
			<# } ); #>
		</div>
		<# } #>
		<?php
	}
}
