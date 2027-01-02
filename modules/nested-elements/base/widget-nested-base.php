<?php
namespace Refraction\Modules\NestedElements\Base;

use Refraction\Plugin;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Used to create a new widget that can be nested inside other widgets.
 */
abstract class Widget_Nested_Base extends Widget_Base {

	public function render_markdown(): string {
		return \Refraction\Element_Base::render_markdown();
	}

	/**
	 * Get default children elements structure.
	 *
	 * @return array
	 */
	abstract protected function get_default_children_elements();

	/**
	 * Get repeater title setting key name.
	 *
	 * @return string
	 */
	abstract protected function get_default_repeater_title_setting_key();

	/**
	 * Get default children title for the navigator, using `%d` as index in the format.
	 *
	 * @note The title in this method is used to set the default title for each created child in nested element.
	 * for handling the children title for new created widget(s), use `get_default_children_elements()` method,
	 * eg:
	 * [
	 *      'elType' => 'container',
	 *      'settings' => [
	 *          '_title' => __( 'Tab #1', 'refraction' ),
	 *      ],
	 * ],
	 * @return string
	 */
	protected function get_default_children_title() {
		/* translators: %d: Item index. */
		return esc_html__( 'Item #%d', 'refraction' );
	}

	/**
	 * Get default children placeholder selector, Empty string, means will be added at the end view.
	 *
	 * @return string
	 */
	protected function get_default_children_placeholder_selector() {
		return '';
	}

	protected function get_default_children_container_placeholder_selector() {
		return '';
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/**
	 * Whether a slide (item) added in the editor starts as a copy of a default child's inner elements (0.111.0), so a
	 * widget whose slides have a fixed inner layout (Focus Stack: Header, Content, Footer) gets it on every new slide
	 * instead of an empty container. Off: a new item is an empty container, as before.
	 */
	protected function new_items_like_defaults(): bool {
		return false;
	}

	/**
	 * What a new item copies, in turn (0.152.0-foundation.4), when it should not be any default child: Ring Diagram's
	 * new points copy a point, never the hub. Empty: the default children (see new_items_like_defaults()).
	 */
	protected function get_new_item_elements(): array {
		return [];
	}

	/**
	 * The content a row with a role starts with (0.144.0): [ role => container element ], e.g. Pin Board's heading and
	 * footer. A row with a role is added with that role in its model (document/repeater/insert).
	 */
	protected function get_default_role_elements(): array {
		return [];
	}

	/**
	 * @inheritDoc
	 *
	 * To support nesting.
	 */
	protected function _get_default_child_type( array $element_data ) {
		return Plugin::$instance->elements_manager->get_element_types( $element_data['elType'] );
	}

	/**
	 * A new widget's items, and items added later, start as empty containers (owner, 0.177.3): the sample headings,
	 * texts and buttons a widget's defaults describe are left out, while its containers (an item's inner layout, such
	 * as a slide's text column) stay.
	 *
	 * @param array $elements Elements.
	 * @return array The elements without widgets.
	 */
	public static function without_widgets( array $elements ): array {
		$kept = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) || 'widget' === ( $element['elType'] ?? '' ) ) {
				continue;
			}

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element['elements'] = self::without_widgets( $element['elements'] );
			}

			$kept[] = $element;
		}

		return $kept;
	}

	/**
	 * The containers are not the items of a list (0.228.0): adding, copying, moving or removing a list item leaves them
	 * alone. Scroll Gallery: a list of pictures, and one container for the text.
	 */
	protected function has_fixed_children(): bool {
		return false;
	}

	/**
	 * @inheritDoc
	 *
	 * Adding new 'defaults' config for handling children elements.
	 */
	protected function get_initial_config() {
		return array_merge( parent::get_initial_config(), [
			'defaults' => [
				'elements' => self::without_widgets( $this->get_default_children_elements() ),
				'elements_title' => $this->get_default_children_title(),
				'elements_placeholder_selector' => $this->get_default_children_placeholder_selector(),
				'child_container_placeholder_selector' => $this->get_default_children_container_placeholder_selector(),
				'repeater_title_setting' => $this->get_default_repeater_title_setting_key(),
				'role_elements' => (object) array_map( static fn ( $element ) => self::without_widgets( [ $element ] )[0] ?? $element, $this->get_default_role_elements() ),
				'new_item_elements' => self::without_widgets( $this->get_new_item_elements() ),
			],
			'support_nesting' => true,
			'fixed_children' => $this->has_fixed_children(),
			'new_items_like_defaults' => $this->new_items_like_defaults(),
		] );
	}

	/**
	 * @inheritDoc
	 *
	 * Each element including its children elements.
	 */
	public function get_raw_data( $with_html_content = false ) {
		$elements = [];
		$data = $this->get_data();

		$children = $this->get_children();

		foreach ( $children as $child ) {
			$child_raw_data = $child->get_raw_data( $with_html_content );

			$elements[] = $child_raw_data;
		}

		return [
			'id' => $this->get_id(),
			'elType' => $data['elType'],
			'widgetType' => $data['widgetType'],
			'settings' => $data['settings'],
			'elements' => $elements,
		];
	}

	/**
	 * Print child, helper method to print the child element.
	 *
	 * @param int $index
	 */
	public function print_child( $index ) {
		$children = $this->get_children();

		if ( ! empty( $children[ $index ] ) ) {
			$children[ $index ]->print_element();
		}
	}

	protected function content_template_single_repeater_item() {}

	public function print_template() {
		parent::print_template();
		if ( $this->get_initial_config()['support_improved_repeaters'] ?? false ) {
			?>
			<script type="text/html" id="tmpl-refraction-<?php echo esc_attr( $this->get_name() ); ?>-content-single">
				<?php $this->content_template_single_repeater_item(); ?>
			</script>
			<?php
		}
	}
}
