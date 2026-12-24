<?php
namespace Refraction\Modules\Addons\Widgets;

use Refraction\Controls_Manager;
use Refraction\Plugin;
use Refraction\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Stands in for a widget whose code is not here, in the editor only (Classes\Missing_Widgets). It is never saved and
 * never offered in the panel; visitors see nothing in its place.
 */
class Missing_Widget extends Widget_Base {

	const NAME = 'refraction-missing-widget';

	public function get_name() {
		return self::NAME;
	}

	public function get_title() {
		return esc_html__( 'Missing widget', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-warning';
	}

	public function show_in_panel() {
		return false;
	}

	protected function is_dynamic_content(): bool {
		return false;
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_missing', [ 'label' => esc_html__( 'Missing widget', 'refraction' ) ] );

		$this->add_control( 'missing_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'You can move, copy or delete this widget. Its own settings come back with the add-on or plugin that made it.', 'refraction' ),
			'content_classes' => 'refraction-panel-alert refraction-panel-alert-info',
		] );

		foreach ( [ 'missing_title', 'missing_text', 'missing_element' ] as $key ) {
			$this->add_control( $key, [ 'type' => Controls_Manager::HIDDEN ] );
		}

		$this->end_controls_section();
	}

	protected function render() {
		if ( ! Plugin::$instance->editor->is_edit_mode() && ! Plugin::$instance->preview->is_preview_mode() ) {
			return;
		}

		$this->box( esc_html( $this->get_settings( 'missing_title' ) ), esc_html( $this->get_settings( 'missing_text' ) ) );
	}

	protected function content_template() {
		$this->box( '{{ settings.missing_title }}', '{{ settings.missing_text }}' );
	}

	/** One box for both, styled here: it is the only thing this widget ever shows. */
	private function box( string $title, string $text ): void {
		?>
		<div class="rf-missing" style="padding:20px 24px;border:1px dashed #868fa1;border-radius:8px;background:#f3f4f7;color:#1c1f26;font:400 14px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;text-align:start">
			<strong style="display:block;font-weight:600"><?php echo $title; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped by the callers. ?></strong>
			<span style="color:#5a616d"><?php echo $text; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped by the callers. ?></span>
		</div>
		<?php
	}
}
