<?php
namespace Refraction\Modules\ProWidgets\Base;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Background;
use Refraction\Group_Control_Border;
use Refraction\Group_Control_Box_Shadow;
use Refraction\Group_Control_Typography;
use Refraction\Includes\Widgets\Parts\Part_Controls;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\ProWidgets\Module;
use Refraction\Utils;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Shared plumbing for the widgets in the "Advanced" category: category, wrapper, and small helpers that
 * keep every widget's controls consistent (style sections, text/box/button styling, button output).
 */
abstract class Pro_Widget extends Widget_Base {

	public function get_categories() {
		return [ Module::CATEGORY ];
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	/* -------------------------------------------------------------- sections */

	protected function content_section( string $id, string $label, array $condition = [] ): void {
		$args = [
			'label' => $label,
			'tab' => Controls_Manager::TAB_CONTENT,
		];
		if ( $condition ) {
			$args['condition'] = $condition;
		}
		$this->start_controls_section( $id, $args );
	}

	protected function style_section( string $id, string $label, array $condition = [] ): void {
		$args = [
			'label' => $label,
			'tab' => Controls_Manager::TAB_STYLE,
		];
		if ( $condition ) {
			$args['condition'] = $condition;
		}
		$this->start_controls_section( $id, $args );
	}

	protected function end_section(): void {
		$this->end_controls_section();
	}

	/* ------------------------------------------------------- style helpers */

	/**
	 * Color + typography for one text element.
	 */
	protected function text_style( string $prefix, string $selector, array $condition = [] ): void {
		$this->add_control(
			$prefix . '_color',
			[
				'label' => esc_html__( 'Color', 'refraction' ),
				'type' => Controls_Manager::COLOR,
				'selectors' => [ $selector => 'color: {{VALUE}};' ],
				'condition' => $condition,
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => $prefix . '_typography',
				'selector' => $selector,
				'condition' => $condition,
			]
		);
	}

	/**
	 * Background, border, radius, padding and shadow for a box.
	 */
	protected function box_style( string $prefix, string $selector, array $condition = [] ): void {
		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name' => $prefix . '_background',
				'types' => [ 'classic', 'gradient' ],
				'selector' => $selector,
				'condition' => $condition,
			]
		);

		$this->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name' => $prefix . '_border',
				'selector' => $selector,
				'condition' => $condition,
			]
		);

		$this->add_responsive_control(
			$prefix . '_radius',
			[
				'label' => esc_html__( 'Border Radius', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%', 'em', 'rem' ],
				'selectors' => [ $selector => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
				'condition' => $condition,
			]
		);

		$this->add_responsive_control(
			$prefix . '_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%', 'em', 'rem' ],
				'selectors' => [ $selector => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
				'condition' => $condition,
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name' => $prefix . '_shadow',
				'selector' => $selector,
				'condition' => $condition,
			]
		);
	}

	/** @param string $rows Lines drawn as flex rows (a price, a list row): text-align alone does not move those. */
	protected function align_control( string $name, string $selector, array $condition = [], string $label = '', string $rows = '' ): void {
		$this->add_responsive_control(
			$name,
			[
				'label' => $label ? $label : esc_html__( 'Alignment', 'refraction' ),
				'type' => Controls_Manager::CHOOSE,
				'options' => [
					'left' => [
						'title' => esc_html__( 'Left', 'refraction' ),
						'icon' => 'rficon-text-align-left',
					],
					'center' => [
						'title' => esc_html__( 'Center', 'refraction' ),
						'icon' => 'rficon-text-align-center',
					],
					'right' => [
						'title' => esc_html__( 'Right', 'refraction' ),
						'icon' => 'rficon-text-align-right',
					],
				],
				'selectors' => [ $selector => 'text-align: {{VALUE}};' ] + ( $rows ? [ $rows => 'justify-content: {{VALUE}};' ] : [] ),
				'condition' => $condition,
			]
		);
	}

	protected function space_control( string $name, string $label, string $selector, string $property = 'margin-bottom', array $condition = [], array $range_max = [ 'px' => [ 'max' => 100 ] ] ): void {
		$this->add_responsive_control(
			$name,
			[
				'label' => $label,
				'type' => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', 'rem' ],
				'range' => $range_max,
				'selectors' => [ $selector => $property . ': {{SIZE}}{{UNIT}};' ],
				'condition' => $condition,
			]
		);
	}

	/* --------------------------------------------------------------- buttons */

	/**
	 * The Button widget as a part of this widget (0.152.0-foundation.6): its Content section (type, text, link, size,
	 * icon, icon position and spacing, ID) and its Style sections (alignment, typography, Normal / Hover colors and
	 * backgrounds, shadow, hover effect, border, radius, padding; the icon), the very settings of the Button widget,
	 * under the prefix. Call it outside any section. See Includes\Widgets\Parts\Part_Controls.
	 *
	 * @param string $prefix       Setting prefix (`btn`: `btn_text`, `btn_link`...).
	 * @param string $default_text The button's text to start with.
	 * @param array  $args         `condition`, `label` (the sections' name, "Button"), `defaults` [ Button setting => value ],
	 *                             `which`: 'content', 'style' or 'all' (call it twice to put each where it belongs),
	 *                             `exclude`: Button settings left out (`text`, `link` when each item has its own),
	 *                             `global_defaults`: see Part_Controls::add() (an outlined button starts with 'fonts').
	 */
	protected function button_part( string $prefix, string $default_text, array $args = [] ): void {
		$label = $args['label'] ?? esc_html__( 'Button', 'refraction' );
		$which = $args['which'] ?? 'all';
		$sections = [];

		if ( 'style' !== $which ) {
			$sections['section_button'] = [ 'label' => $label ];
		}

		if ( 'content' !== $which ) {
			$sections['section_style'] = [ 'label' => $label ];
			/* translators: %s: The button's name ("Button"). */
			$sections['section_style_icon'] = [ 'label' => sprintf( esc_html__( '%s icon', 'refraction' ), $label ) ];
		}

		Part_Controls::add( $this, 'button', $prefix, $sections, [
			'condition' => $args['condition'] ?? [],
			'defaults' => array_merge( [ 'text' => $default_text ], $args['defaults'] ?? [] ),
			// Settings the widget gives each button itself (a slide's own text and link).
			'exclude' => $args['exclude'] ?? [],
			'global_defaults' => $args['global_defaults'] ?? true,
		] );
	}

	/** Prints a button part (button_part()). `$override`: settings without the prefix (a slide's own text and link). */
	protected function render_button_part( array $settings, string $prefix, array $classes = [], array $override = [] ): void {
		Part_Render::print( $this, 'button', $prefix, $settings, $override, $classes );
	}

	/**
	 * Old names of a button's style settings (button_style_controls()) and their names in a button part, as prefix
	 * rules for migrate_settings(). Longest first.
	 */
	protected static function button_style_renames( string $old, string $part ): array {
		return [
			$old . '_text_color_normal' => $part . '_button_text_color',
			$old . '_text_color_hover' => $part . '_hover_color',
			$old . '_border_color_normal' => $part . '_border_color',
			$old . '_border_color_hover' => $part . '_button_hover_border_color',
			$old . '_bg_normal_' => $part . '_background_',
			$old . '_bg_hover_' => $part . '_button_background_hover_',
			$old . '_typography_' => $part . '_typography_',
			$old . '_border_' => $part . '_border_',
			$old . '_radius' => $part . '_border_radius',
			$old . '_padding' => $part . '_text_padding',
			$old . '_shadow_' => $part . '_button_box_shadow_',
		];
	}

	/** Prefix renames of saved settings (old => new), see migrate_settings(). */
	protected function settings_renames(): array {
		return [];
	}

	/** Moves saved settings from their old names (settings_renames()), never over a value saved under the new one. */
	protected function migrate_settings( array $settings ): array {
		$rules = $this->settings_renames();

		if ( ! $rules ) {
			return $settings;
		}

		foreach ( $settings as $key => $value ) {
			foreach ( $rules as $old => $new ) {
				if ( 0 !== strpos( (string) $key, $old ) ) {
					continue;
				}

				$target = $new . substr( (string) $key, strlen( $old ) );

				if ( ! array_key_exists( $target, $settings ) ) {
					$settings[ $target ] = $value;
				}

				unset( $settings[ $key ] );
				break;
			}
		}

		return $settings;
	}

	/**
	 * Content controls of a button: text + link.
	 */
	protected function button_content_controls( string $prefix, string $default_text, array $condition = [] ): void {
		$this->add_control(
			$prefix . '_text',
			[
				'label' => esc_html__( 'Button Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'default' => $default_text,
				'dynamic' => [ 'active' => true ],
				'label_block' => true,
				'condition' => $condition,
			]
		);

		$this->add_control(
			$prefix . '_link',
			[
				'label' => esc_html__( 'Button Link', 'refraction' ),
				'type' => Controls_Manager::URL,
				'dynamic' => [ 'active' => true ],
				'placeholder' => esc_html__( 'https://your-link.com', 'refraction' ),
				'default' => [ 'url' => '#' ],
				'condition' => $condition,
			]
		);
	}

	/**
	 * Style controls of a button: typography, normal/hover colors, border, radius, padding, shadow.
	 */
	protected function button_style_controls( string $prefix, string $selector, array $condition = [] ): void {
		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name' => $prefix . '_typography',
				'selector' => $selector,
				'condition' => $condition,
			]
		);

		$this->start_controls_tabs( $prefix . '_tabs', [ 'condition' => $condition ] );

		foreach ( [
			'normal' => [ esc_html__( 'Normal', 'refraction' ), '' ],
			'hover' => [ esc_html__( 'Hover', 'refraction' ), ':hover, ' . $selector . ':focus' ],
		] as $state => $info ) {
			$this->start_controls_tab( $prefix . '_tab_' . $state, [ 'label' => $info[0] ] );

			$this->add_control(
				$prefix . '_text_color_' . $state,
				[
					'label' => esc_html__( 'Text Color', 'refraction' ),
					'type' => Controls_Manager::COLOR,
					'selectors' => [ $selector . $info[1] => 'color: {{VALUE}};' ],
				]
			);

			$this->add_group_control(
				Group_Control_Background::get_type(),
				[
					'name' => $prefix . '_bg_' . $state,
					'types' => [ 'classic', 'gradient' ],
					'exclude' => [ 'image' ],
					'selector' => $selector . $info[1],
				]
			);

			$this->add_control(
				$prefix . '_border_color_' . $state,
				[
					'label' => esc_html__( 'Border Color', 'refraction' ),
					'type' => Controls_Manager::COLOR,
					'selectors' => [ $selector . $info[1] => 'border-color: {{VALUE}};' ],
				]
			);

			$this->end_controls_tab();
		}

		$this->end_controls_tabs();

		$this->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name' => $prefix . '_border',
				'selector' => $selector,
				'condition' => $condition,
			]
		);

		$this->add_responsive_control(
			$prefix . '_radius',
			[
				'label' => esc_html__( 'Border Radius', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%', 'em', 'rem' ],
				'selectors' => [ $selector => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
				'condition' => $condition,
			]
		);

		$this->add_responsive_control(
			$prefix . '_padding',
			[
				'label' => esc_html__( 'Padding', 'refraction' ),
				'type' => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%', 'em', 'rem' ],
				'selectors' => [ $selector => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
				'condition' => $condition,
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name' => $prefix . '_shadow',
				'selector' => $selector,
				'condition' => $condition,
			]
		);
	}

	/**
	 * Print a button (an `a`, or a `span` when there is no link). Text is escaped.
	 */
	protected function render_button( array $settings, string $prefix, string $extra_class = '', string $key_suffix = '' ): void {
		$text = $settings[ $prefix . '_text' ] ?? '';

		if ( Utils::is_empty( $text ) ) {
			return;
		}

		$key = $prefix . '_button' . $key_suffix;
		$link = $settings[ $prefix . '_link' ] ?? [];

		$this->add_render_attribute( $key, 'class', array_filter( [ 'refraction-pro-button', $extra_class ] ) );

		if ( ! empty( $link['url'] ) ) {
			$this->add_link_attributes( $key, $link );
			if ( ! empty( $link['is_external'] ) ) {
				$this->add_render_attribute( $key, 'rel', 'noopener' );
			}
			$tag = 'a';
		} else {
			$tag = 'span';
		}

		?>
		<<?php Utils::print_validated_html_tag( $tag ); ?> <?php $this->print_render_attribute_string( $key ); ?>>
			<?php echo esc_html( $text ); ?>
		</<?php Utils::print_validated_html_tag( $tag ); ?>>
		<?php
	}

	/**
	 * Heading tag options.
	 */
	protected function heading_tag_options(): array {
		return [
			'h1' => 'H1',
			'h2' => 'H2',
			'h3' => 'H3',
			'h4' => 'H4',
			'h5' => 'H5',
			'h6' => 'H6',
			'div' => 'div',
			'span' => 'span',
			'p' => 'p',
		];
	}

	/**
	 * Hint shown only inside the editor (never on the front end).
	 */
	protected function render_editor_hint( string $message ): void {
		if ( ! \Refraction\Plugin::$instance->editor->is_edit_mode() ) {
			return;
		}

		echo '<div class="refraction-pro-hint">' . esc_html( $message ) . '</div>';
	}
}
