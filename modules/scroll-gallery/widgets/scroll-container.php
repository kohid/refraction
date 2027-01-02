<?php
namespace Refraction\Modules\ScrollGallery\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Css_Filter;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Plugin;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Scroll Container (0.234.0): Scroll Gallery's movements with an empty container in place of each picture, for any
 * widgets. Every row of the list is a container; the row that "Stays in the middle" holds the words the others move
 * round.
 *
 * Markup: Scroll Gallery's, with .rf-sg--boxes, and .rf-sg__items > .rf-sg__item > .rf-sg__slot > the container (the
 * words: .rf-sg__center.rf-sg__slot), in the order of the list: the editor finds a row's place by counting the slots.
 * The same script, sums and stylesheet; what is different for containers is under `this.boxes` and `all` there.
 */
class Scroll_Container extends Scroll_Gallery {

	public function get_name() {
		return 'refraction-scroll-container';
	}

	public function get_title() {
		return esc_html__( 'Scroll Container', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-container';
	}

	public function get_keywords() {
		return [ 'scroll', 'container', 'cards', 'nested', 'gallery', 'orbit', 'circle', 'explode', 'grid', 'diagonal', 'parallax', 'sticky', 'animation', 'hero' ];
	}

	/** Every row has its own container. */
	protected function has_fixed_children(): bool {
		return false;
	}

	protected function get_default_children_elements() {
		$container = static fn ( string $title ): array => [
			'elType' => 'container',
			'settings' => [ '_title' => $title, 'content_width' => 'full' ],
			'elements' => [],
		];
		$list = [ $container( esc_html__( 'Words', 'refraction' ) ) ];

		for ( $i = 1; $i <= 6; $i++ ) {
			$list[] = $container( sprintf( $this->get_default_children_title(), $i ) );
		}

		return $list;
	}

	protected function get_default_children_title() {
		/* translators: %d: Container number. */
		return esc_html__( 'Container %d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rf-sg__items';
	}

	protected function get_default_children_container_placeholder_selector() {
		return '.rf-sg__slot';
	}

	protected function register_controls() {
		$this->containers_controls();
		$this->movement_controls();
		$this->text_controls();
		$this->screens_controls();
		$this->container_style();
		$this->container_words();
	}

	// ------------------------------------------------------------------ content

	private function containers_controls(): void {
		$this->start_controls_section( 'section_containers', [ 'label' => esc_html__( 'Containers', 'refraction' ) ] );
		$item = new Repeater();

		$item->add_control( 'item_title', [
			'label' => esc_html__( 'Name', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'default' => esc_html__( 'Container', 'refraction' ),
			'label_block' => true,
			'description' => esc_html__( 'For you, in this list and in Structure. Visitors do not see it.', 'refraction' ),
		] );
		$item->add_control( 'role', [
			'label' => esc_html__( 'What It Does', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'label_block' => true,
			'options' => [
				'' => esc_html__( 'Moves with the scroll', 'refraction' ),
				'middle' => esc_html__( 'Stays in the middle, for the words', 'refraction' ),
			],
			'description' => esc_html__( 'One can stay in the middle: the first in the list that is set to.', 'refraction' ),
		] );
		$item->add_control( 'own_size', [
			'label' => esc_html__( 'Size Next To The Others (%)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ '%' ],
			'range' => [ '%' => [ 'min' => 40, 'max' => 180 ] ],
			'default' => [ 'unit' => '%', 'size' => '' ],
			'selectors' => [ $this->root() . ' {{CURRENT_ITEM}}' => '--rf-sg-own: calc({{SIZE}} / 100);' ],
			'condition' => [ 'role' => '' ],
		] );

		$rows = [ [ 'item_title' => esc_html__( 'Words', 'refraction' ), 'role' => 'middle' ] ];

		for ( $i = 1; $i <= 6; $i++ ) {
			$rows[] = [ 'item_title' => sprintf( $this->get_default_children_title(), $i ) ];
		}

		$this->add_control( 'items', [
			'label' => esc_html__( 'Containers', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $item->get_controls(),
			'default' => $rows,
			'title_field' => '{{{ item_title }}}',
			'button_text' => esc_html__( 'Add Container', 'refraction' ),
			'description' => esc_html__( 'Drop any widgets in them. Pick one here and it comes on the screen. In the exploding grid the first one that moves fills the screen.', 'refraction' ),
		] );
		$this->end_controls_section();
	}

	/** Other words for a setting that has a value per screen size. */
	private function say( string $id, array $args ): void {
		foreach ( Plugin::$instance->breakpoints->get_active_devices_list() as $device ) {
			$name = 'desktop' === $device ? $id : $id . '_' . $device;

			if ( $this->get_controls( $name ) ) {
				$this->update_control( $name, $args );
			}
		}
	}

	/** Scroll Gallery's settings, said of containers. */
	private function container_words(): void {
		$this->update_control( 'move', [ 'options' => [
			'gather' => esc_html__( 'Gather around: containers circle in round the words', 'refraction' ),
			'grid' => esc_html__( 'Exploding grid: one fills the screen, the rest fly out', 'refraction' ),
			'orbit' => esc_html__( 'Orbit: round the words, leaving one by one', 'refraction' ),
			'diagonal' => esc_html__( 'Diagonal: a row that crosses the screen', 'refraction' ),
			'trio' => esc_html__( 'Trio: three side by side, then the next ones', 'refraction' ),
		], 'description' => esc_html__( 'Everything in them can always be read: where they do not fit in the movement, as on a phone, they come one after another.', 'refraction' ) ] );
		$this->update_control( 'preview', [ 'description' => esc_html__( '0 is the start, 100 the end. Empty: the part that shows the most, or the container you picked. Only for working here: visitors see it move with their scroll.', 'refraction' ) ] );
		$this->update_control( 'soft', [ 'description' => esc_html__( 'The containers glide after the scroll instead of stopping with it.', 'refraction' ) ] );
		$this->update_control( 'section_text', [ 'label' => esc_html__( 'Words In The Middle', 'refraction' ) ] );
		$this->update_control( 'text_tip', [ 'raw' => esc_html__( 'The words are the container that stays in the middle. Remove it from the list for containers alone.', 'refraction' ) ] );
		$this->update_control( 'text_show', [ 'description' => esc_html__( 'The exploding grid shows them at the end, on the container that fills the screen. The others show them all the time.', 'refraction' ) ] );
		$this->say( 'show', [
			'label' => esc_html__( 'Containers Shown', 'refraction' ),
			'description' => esc_html__( 'The first ones of the list. Empty: all. The rest is not there for visitors on that screen.', 'refraction' ),
		] );
		$this->update_control( 'show_mobile', [ 'default' => '' ] );
		$this->update_control( 'still_on', [ 'description' => esc_html__( 'The words with the containers in rows under them. Visitors who ask for less motion see it on every screen, and so does everybody where a container is taller than the screen.', 'refraction' ) ] );
	}

	// ------------------------------------------------------------------ style

	private function container_style(): void {
		$root = $this->root();
		$slot = $root . ' .rf-sg__item > .rf-sg__slot';

		$this->start_controls_section( 'section_style_containers', [
			'label' => esc_html__( 'Containers', 'refraction' ),
			'tab' => Controls_Manager::TAB_STYLE,
		] );
		$this->add_control( 'box_tip', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'The look they share. A container can have its own: pick it and use its Style tab.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );

		// Given when they are made: on the site, a setting that writes CSS no longer has its options afterwards.
		$shapes = [ 'auto' => esc_html__( 'As tall as what is in it', 'refraction' ) ] + self::shapes();
		$each = [ 'auto' => '--rf-sg-ratio: 1; --rf-sg-shape: auto' ];

		foreach ( array_keys( self::shapes() ) as $shape ) {
			$each[ $shape ] = '--rf-sg-ratio: ' . $shape . '; --rf-sg-shape: ' . $shape;
		}

		$this->size_controls( [
			'options' => $shapes,
			'description' => esc_html__( 'At least: a container gets taller when what is in it needs it.', 'refraction' ),
			'selectors_dictionary' => $each,
			'selectors' => [ $root => '{{VALUE}};' ],
		], [
			'default' => [ 'unit' => 'px', 'size' => '' ],
			'mobile_default' => [ 'unit' => 'px', 'size' => '' ],
		] );
		$this->say( 'size', [ 'description' => esc_html__( 'Of the screen. Empty: what suits the movement. They are drawn a little smaller where they would not all fit.', 'refraction' ) ] );
		$this->say( 'gap', [ 'description' => esc_html__( 'Between the containers, and between them and the words.', 'refraction' ) ] );
		$this->add_responsive_control( 'box_padding', [
			'label' => esc_html__( 'Space Inside', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px', '%', 'em', 'rem', 'custom' ],
			'selectors' => [ $slot => '--rf-sg-pad-top: {{TOP}}{{UNIT}}; --rf-sg-pad-right: {{RIGHT}}{{UNIT}}; --rf-sg-pad-bottom: {{BOTTOM}}{{UNIT}}; --rf-sg-pad-left: {{LEFT}}{{UNIT}};' ],
		] );

		$this->start_controls_tabs( 'box_states', [ 'separator' => 'before' ] );

		foreach ( [
			'box' => [ esc_html__( 'Normal', 'refraction' ), $slot ],
			'box_hover' => [ esc_html__( 'Hover', 'refraction' ), $root . ' .rf-sg__item:is(:hover, :focus-within) > .rf-sg__slot' ],
		] as $state => [ $label, $selector ] ) {
			$this->start_controls_tab( $state . '_state', [ 'label' => $label ] );

			if ( 'box_hover' === $state ) {
				$this->add_control( 'zoom', [
					'label' => esc_html__( 'Grows To (%)', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'size_units' => [ '%' ],
					'range' => [ '%' => [ 'min' => 90, 'max' => 120 ] ],
					'default' => [ 'unit' => '%', 'size' => 100 ],
					'selectors' => [ $root => '--rf-sg-zoom: calc({{SIZE}} / 100);' ],
				] );
			}

			$this->add_group_control( Group_Control_Background::get_type(), [ 'name' => $state, 'types' => [ 'classic', 'gradient' ], 'selector' => $selector ] );
			$this->add_control( $state . '_opacity', [
				'label' => esc_html__( 'Opacity', 'refraction' ),
				'type' => Controls_Manager::SLIDER,
				'range' => [ 'px' => [ 'min' => 0.1, 'max' => 1, 'step' => 0.01 ] ],
				'selectors' => [ $selector => 'opacity: {{SIZE}};' ],
			] );
			$this->add_group_control( Group_Control_Css_Filter::get_type(), [ 'name' => $state . '_filter', 'selector' => $selector ] );
			$this->add_group_control( Group_Control_Border::get_type(), [ 'name' => $state . '_border', 'selector' => $selector ] );
			$this->add_group_control( Group_Control_Box_Shadow::get_type(), [ 'name' => $state . '_shadow', 'selector' => $selector ] );

			if ( 'box_hover' === $state ) {
				$this->add_control( 'hover_speed', [
					'label' => esc_html__( 'Duration (ms)', 'refraction' ),
					'type' => Controls_Manager::SLIDER,
					'range' => [ 'px' => [ 'min' => 0, 'max' => 1500, 'step' => 50 ] ],
					'default' => [ 'unit' => 'px', 'size' => 400 ],
					'selectors' => [ $root => '--rf-sg-speed: {{SIZE}}ms;' ],
				] );
			}

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_control( 'shade', [
			'label' => esc_html__( 'Shade On The Big One', 'refraction' ),
			'type' => Controls_Manager::COLOR,
			'description' => esc_html__( 'Comes with the words in the middle, so that they can be read on a container with a picture. It covers what is in that container.', 'refraction' ),
			'selectors' => [ $root => '--rf-sg-shade: {{VALUE}};' ],
			'condition' => [ 'move' => 'grid' ],
			'separator' => 'before',
		] );
		$this->end_controls_section();
	}

	// ------------------------------------------------------------------ output

	/** The place of the row that stays in the middle, or -1. */
	private static function middle( array $items ): int {
		foreach ( $items as $index => $item ) {
			if ( 'middle' === ( $item['role'] ?? '' ) ) {
				return (int) $index;
			}
		}

		return -1;
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		$move = in_array( $settings['move'] ?? '', self::MOVES, true ) ? $settings['move'] : 'gather';
		$items = array_values( array_filter( (array) ( $settings['items'] ?? [] ), 'is_array' ) );
		$middle = self::middle( $items );
		?>
		<div class="rf-sg rf-sg--boxes rf-sg--<?php echo esc_attr( $move ); ?> is-live">
			<div class="rf-sg__stage">
				<div class="rf-sg__items">
					<?php foreach ( $items as $index => $item ) :
						$own = 'refraction-repeater-item-' . ( $item['_id'] ?? $index );

						if ( $middle === $index ) : ?>
							<div class="rf-sg__center rf-sg__slot <?php echo esc_attr( $own ); ?>"><?php $this->print_child( $index ); ?></div>
						<?php else : ?>
							<div class="rf-sg__item <?php echo esc_attr( $own ); ?>"><div class="rf-sg__slot"><?php $this->print_child( $index ); ?></div></div>
						<?php endif;
					endforeach; ?>
				</div>
			</div>
		</div>
		<?php
	}

	protected function content_template() {
		?>
		<# const items = settings.items || [], middle = items.findIndex( ( item ) => 'middle' === item.role ); #>
		<div class="rf-sg rf-sg--boxes rf-sg--{{ settings.move }} is-live">
			<div class="rf-sg__stage">
				<div class="rf-sg__why rf-sg__why--instead"><?php echo esc_html__( 'One after another: at this screen size the containers are too big for the movement you chose. Make them shorter or narrower to see it. This note is only here in the editor.', 'refraction' ); ?></div>
				<div class="rf-sg__why rf-sg__why--full"><?php echo esc_html__( 'Simple grid: at this screen size the containers are too tall to move. Make them shorter. This note is only here in the editor.', 'refraction' ); ?></div>
				<div class="rf-sg__items">
					<# _.each( items, ( item, index ) => {
						if ( index === middle ) { #>
							<div class="rf-sg__center rf-sg__slot refraction-repeater-item-{{ item._id }}"></div>
						<# } else { #>
							<div class="rf-sg__item refraction-repeater-item-{{ item._id }}"><div class="rf-sg__slot"></div></div>
						<# }
					} ); #>
				</div>
			</div>
		</div>
		<?php
	}
}
