<?php
namespace Refraction\Modules\FormBuilder\Widgets;

use Refraction\Controls_Manager;
use Refraction\Group_Control_Typography;
use Refraction\Icons_Manager;
use Refraction\Modules\FormBuilder\Base\Field_Settings;
use Refraction\Modules\FormBuilder\Classes\Conditions;
use Refraction\Modules\FormBuilder\Classes\Editor_Forms;
use Refraction\Modules\FormBuilder\Classes\Form_Buttons;
use Refraction\Modules\FormBuilder\Classes\Shortcodes;
use Refraction\Modules\NestedElements\Base\Widget_Nested_Base;
use Refraction\Modules\NestedElements\Controls\Control_Nested_Repeater;
use Refraction\Plugin;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A multi-step form: each step is a container you fill with fields. On the site one step shows at a time with Back /
 * Next and the progress chosen in the form settings; each step is checked before the next one opens.
 */
class Steps extends Widget_Nested_Base {

	use Field_Settings;

	/** What a step's title can be (0.200.0). */
	const TITLE_TAGS = [ 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'p' ];

	public function get_name() {
		return Editor_Forms::STEPS;
	}

	public function get_title() {
		return esc_html__( 'Steps', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-navigation-horizontal';
	}

	public function get_keywords() {
		return [ 'form', 'steps', 'wizard', 'multi-step', 'page' ];
	}

	public function has_widget_inner_wrapper(): bool {
		return false;
	}

	protected function step_container( int $index ): array {
		/* translators: %d: Step number. */
		return [ 'elType' => 'container', 'settings' => [ '_title' => sprintf( __( 'Step %d', 'refraction' ), $index ), 'content_width' => 'full' ] ];
	}

	protected function get_default_children_elements() {
		return [ $this->step_container( 1 ), $this->step_container( 2 ) ];
	}

	protected function get_default_repeater_title_setting_key() {
		return 'step_title';
	}

	protected function get_default_children_title() {
		/* translators: %d: Step number. */
		return esc_html__( 'Step %d', 'refraction' );
	}

	protected function get_default_children_placeholder_selector() {
		return '.rfb-steps-editor';
	}

	protected function get_default_children_container_placeholder_selector() {
		return '.rfb-step-slot';
	}

	/** Each step box goes into its own slot, under the step's title, like the items of the editor's accordion. */
	protected function get_initial_config(): array {
		return array_merge( parent::get_initial_config(), [
			'support_improved_repeaters' => true,
			'target_container' => [ '.rfb-steps-editor' ],
			'node' => 'div',
			'is_interlaced' => true,
		] );
	}

	protected function content_template_single_repeater_item() {
		?>
		<div class="rfb-step-slot">
			<div class="rfb-step-head rfb-t-step"><span class="rfb-step-number">{{{ view.collection.length + 1 }}}</span><h3 class="rfb-step-title">{{{ data.step_title }}}</h3></div>
		</div>
		<?php
	}

	/**
	 * Back or Next of this widget, wherever the script puts it: by the class `rfb-from-<widget id>` it adds, repeated so
	 * the Style tab wins over the form's own button look and the theme's.
	 */
	private static function button( string $which ): string {
		// The widget's own Submit carries rfb-steps-submit (0.105.0): a Submit button widget's rfb-submit is not it.
		$which = 'submit' === $which ? 'steps-submit' : $which;

		return '.rfb-btn.rfb-' . $which . '.rfb-' . $which . '.rfb-from-{{ID}}.rfb-from-{{ID}}.rfb-from-{{ID}}';
	}

	/** The step transition's kinds (0.100.0, more 0.101.0). */
	const ANIMATIONS = [ 'fade', 'slide', 'slide_up', 'slide_down', 'slide_flow', 'zoom', 'zoom_out', 'flip', 'flip_x', 'blur', 'rotate', 'skew', 'bounce', 'drop' ];

	/** The step transition as the script reads it: data-rfb-anim, -ms, -delay, -ease, -distance, -stagger; '' for none. */
	public static function animation_attributes( array $settings ): string {
		$kind = (string) ( $settings['step_animation'] ?? '' );

		if ( ! in_array( $kind, self::ANIMATIONS, true ) ) {
			return '';
		}

		$size = static function ( string $key, int $default, int $min, int $max ) use ( $settings ): int {
			$value = $settings[ $key ]['size'] ?? '';

			return is_numeric( $value ) ? (int) max( $min, min( $max, (int) $value ) ) : $default;
		};
		$ease = (string) ( $settings['step_animation_ease'] ?? 'smooth' );

		return ' data-rfb-anim="' . esc_attr( $kind ) . '"'
			. ' data-rfb-anim-ms="' . $size( 'step_animation_ms', 350, 100, 1500 ) . '"'
			. ' data-rfb-anim-delay="' . $size( 'step_animation_delay', 0, 0, 1000 ) . '"'
			. ' data-rfb-anim-ease="' . esc_attr( in_array( $ease, [ 'smooth', 'ease', 'in_out', 'linear', 'back', 'snappy' ], true ) ? $ease : 'smooth' ) . '"'
			. ' data-rfb-anim-distance="' . $size( 'step_animation_distance', 48, 8, 300 ) . '"'
			. ' data-rfb-anim-stagger="' . $size( 'step_animation_stagger', 0, 0, 300 ) . '"';
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_steps', [ 'label' => esc_html__( 'Steps', 'refraction' ) ] );
		$step = new Repeater();
		$step->add_control( 'step_title', [ 'label' => esc_html__( 'Step title', 'refraction' ), 'type' => Controls_Manager::TEXT, 'default' => esc_html__( 'Step', 'refraction' ), 'label_block' => true ] );
		$step->add_control( 'step_description', [ 'label' => esc_html__( 'Description', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true ] );
		$step->add_control( 'step_icon', [ 'label' => esc_html__( 'Icon', 'refraction' ), 'type' => Controls_Manager::ICONS, 'skin' => 'inline', 'label_block' => false, 'exclude_inline_options' => [ 'svg' ], 'description' => esc_html__( 'Shown in place of the step\'s number: in the progress, the sidebar and the accordion. Empty: the number.', 'refraction' ) ] );
		// A step only for some answers (0.200.0): one rule, with a field asked in an earlier step.
		$step->add_control( 'step_if', [ 'label' => esc_html__( 'Show only for some answers', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'separator' => 'before', 'description' => esc_html__( 'Otherwise the step is skipped: left out of the progress, and its fields are not asked for. The last step always shows.', 'refraction' ) ] );
		$step->add_control( 'step_if_field', [ 'label' => esc_html__( 'Field key', 'refraction' ), 'type' => Controls_Manager::TEXT, 'placeholder' => 'service', 'description' => esc_html__( 'The Field key of a field in an earlier step (Advanced > Records table).', 'refraction' ), 'condition' => [ 'step_if' => 'yes' ] ] );
		$step->add_control( 'step_if_op', [ 'label' => esc_html__( 'Condition', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'equals', 'options' => Conditions::operators(), 'condition' => [ 'step_if' => 'yes' ] ] );
		$step->add_control( 'step_if_value', [ 'label' => esc_html__( 'Value', 'refraction' ), 'type' => Controls_Manager::TEXT, 'condition' => [ 'step_if' => 'yes', 'step_if_op!' => [ 'empty', 'not_empty' ] ] ] );
		$this->add_control( 'steps', [
			'label' => esc_html__( 'Steps', 'refraction' ),
			'type' => Control_Nested_Repeater::CONTROL_TYPE,
			'fields' => $step->get_controls(),
			'default' => [ [ 'step_title' => esc_html__( 'Step 1', 'refraction' ) ], [ 'step_title' => esc_html__( 'Step 2', 'refraction' ) ] ],
			'title_field' => '{{ step_title }}',
			'button_text' => esc_html__( 'Add step', 'refraction' ),
		] );
		$this->add_control( 'steps_hint', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'Drop the fields of each step into its box. The progress is in Layout and progress; the texts of Back, Next and Submit are in Back, Next and Submit buttons (empty: the form settings\' own). Submit shows on the last step; a Submit button widget placed in the form takes its place.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );
		// How the form behaves between steps (0.200.0), on the site only.
		$this->add_control( 'steps_visit_heading', [ 'label' => esc_html__( 'For the visitor', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'auto_next', [ 'label' => esc_html__( 'Go on after a choice', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'On a step with one question to pick from (Choice, Rating), picking an answer goes to the next step. Works on the site, not in the editor.', 'refraction' ) ] );
		$this->add_control( 'keep_answers', [ 'label' => esc_html__( 'Keep the answers after a reload', 'refraction' ), 'type' => Controls_Manager::SWITCHER, 'description' => esc_html__( 'In the visitor\'s own browser, until the form is sent or the tab is closed. Not kept: files, signatures and passwords.', 'refraction' ) ] );
		$this->end_controls_section();

		// How the steps are laid out and how the progress shows (0.98.0).
		$this->start_controls_section( 'section_step_layout', [ 'label' => esc_html__( 'Layout and progress', 'refraction' ) ] );
		$this->add_control( 'step_layout', [
			'label' => esc_html__( 'Layout', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'top',
			'options' => [
				'top' => esc_html__( 'Progress on top', 'refraction' ),
				'sidebar' => esc_html__( 'Steps in a sidebar', 'refraction' ),
				'accordion' => esc_html__( 'Accordion: one section per step', 'refraction' ),
			],
			'description' => esc_html__( 'Sidebar: the list of steps beside the form (a row on phones). Accordion: each step a section with its status; the current one is open.', 'refraction' ),
		] );
		$this->add_control( 'step_progress', [
			'label' => esc_html__( 'Progress', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'As in the form settings', 'refraction' ),
				'connected' => esc_html__( 'Circles joined by a line, with ticks', 'refraction' ),
				'steps' => esc_html__( 'Numbered steps', 'refraction' ),
				'bar_percent' => esc_html__( 'Bar with the percentage under it', 'refraction' ),
				'slider' => esc_html__( 'Bar with a knob and a percentage bubble', 'refraction' ),
				'segments' => esc_html__( 'Segments', 'refraction' ),
				'ring' => esc_html__( 'Ring: 2 of 5, with the step and the next one', 'refraction' ),
				'dots' => esc_html__( 'Ring of dots with the percentage', 'refraction' ),
				'chevrons' => esc_html__( 'Arrows', 'refraction' ),
				'bar_label' => esc_html__( 'Bar with the percentage and the step name', 'refraction' ),
				'bar' => esc_html__( 'Plain bar', 'refraction' ),
				'none' => esc_html__( 'None', 'refraction' ),
			],
			'condition' => [ 'step_layout!' => 'accordion' ],
		] );
		// The step's own title (and description) above its fields (0.159.0): shown or hidden, in Edit Mode as on the site.
		$this->add_control( 'step_head_show', [
			'label' => esc_html__( 'Step title above the fields', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'show',
			'options' => [ 'show' => esc_html__( 'Show', 'refraction' ), 'hide' => esc_html__( 'Hide', 'refraction' ) ],
			'selectors_dictionary' => [ 'show' => '', 'hide' => 'display: none;' ],
			'selectors' => [ '{{WRAPPER}} .rfb-step > .rfb-step-head, {{WRAPPER}} .rfb-step-slot > .rfb-step-head' => '{{VALUE}}' ],
			'description' => esc_html__( 'The title (and description) at the top of each step. The progress keeps the step names.', 'refraction' ),
		] );
		$this->add_control( 'step_counter', [
			'label' => esc_html__( 'Show "Step 1/6" above each step', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'condition' => [ 'step_layout!' => 'accordion' ],
		] );
		// How the next step comes in (0.100.0): on the site and in the editor's preview.
		$this->add_control( 'step_animation', [
			'label' => esc_html__( 'Step transition', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => '',
			'options' => [
				'' => esc_html__( 'None', 'refraction' ),
				'fade' => esc_html__( 'Fade', 'refraction' ),
				'slide' => esc_html__( 'Slide (from the side you go to)', 'refraction' ),
				'slide_up' => esc_html__( 'Slide up', 'refraction' ),
				'slide_down' => esc_html__( 'Slide down', 'refraction' ),
				'slide_flow' => esc_html__( 'Slide up or down (with the direction)', 'refraction' ),
				'zoom' => esc_html__( 'Zoom in', 'refraction' ),
				'zoom_out' => esc_html__( 'Zoom out', 'refraction' ),
				'flip' => esc_html__( 'Flip', 'refraction' ),
				'flip_x' => esc_html__( 'Flip down', 'refraction' ),
				'blur' => esc_html__( 'Blur in', 'refraction' ),
				'rotate' => esc_html__( 'Rotate in', 'refraction' ),
				'skew' => esc_html__( 'Skew in', 'refraction' ),
				'bounce' => esc_html__( 'Bounce', 'refraction' ),
				'drop' => esc_html__( 'Drop in', 'refraction' ),
			],
			'separator' => 'before',
			'description' => esc_html__( 'Plays when Next, Back or a step in the progress is used. Visitors who ask for less motion get none.', 'refraction' ),
		] );
		$this->add_control( 'step_animation_ms', [
			'label' => esc_html__( 'Transition duration (ms)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 100, 'max' => 1500, 'step' => 50 ] ],
			'default' => [ 'unit' => 'px', 'size' => 350 ],
			'condition' => [ 'step_animation!' => '' ],
		] );
		$this->add_control( 'step_animation_delay', [
			'label' => esc_html__( 'Delay (ms)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 1000, 'step' => 50 ] ],
			'condition' => [ 'step_animation!' => '' ],
		] );
		$this->add_control( 'step_animation_ease', [
			'label' => esc_html__( 'Easing', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'smooth',
			'options' => [
				'smooth' => esc_html__( 'Smooth (slows down at the end)', 'refraction' ),
				'ease' => esc_html__( 'Ease', 'refraction' ),
				'in_out' => esc_html__( 'Ease in and out', 'refraction' ),
				'linear' => esc_html__( 'Linear', 'refraction' ),
				'back' => esc_html__( 'Overshoot', 'refraction' ),
				'snappy' => esc_html__( 'Snappy', 'refraction' ),
			],
			'condition' => [ 'step_animation!' => '' ],
		] );
		$this->add_control( 'step_animation_distance', [
			'label' => esc_html__( 'Distance (px)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 8, 'max' => 300 ] ],
			'default' => [ 'unit' => 'px', 'size' => 48 ],
			'description' => esc_html__( 'How far slides, skews, rotations and drops travel.', 'refraction' ),
			'condition' => [ 'step_animation' => [ 'slide', 'slide_up', 'slide_down', 'slide_flow', 'skew', 'rotate', 'drop' ] ],
		] );
		$this->add_control( 'step_animation_stagger', [
			'label' => esc_html__( 'Field by field (ms between fields)', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => 300, 'step' => 10 ] ],
			'description' => esc_html__( '0: the whole step at once. Otherwise each field comes in after the one before it.', 'refraction' ),
			'condition' => [ 'step_animation!' => '' ],
		] );
		$this->add_control( 'side_heading', [
			'label' => esc_html__( 'Sidebar heading', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'label_block' => true,
			'placeholder' => esc_html__( 'Set up your booking', 'refraction' ),
			'condition' => [ 'step_layout' => 'sidebar' ],
		] );
		$this->end_controls_section();

		// Back and Next: icons and hover animations (0.97.0), then the rest of the Button widget's settings (0.99.0). The
		// script builds them, wherever the form puts them: the Style tab reaches them by a class naming this widget.
		$this->start_controls_section( 'section_step_buttons', [ 'label' => esc_html__( 'Back, Next and Submit buttons', 'refraction' ) ] );
		$this->add_control( 'animated_buttons_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'For an animated look, put an Animated Button in the form and set its "Acts as" to Steps: Back, Steps: Next or Form: Submit: it takes the place of the button here, on the same steps.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );
		$this->add_responsive_control( 'nav_align', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				'space-between' => [ 'title' => esc_html__( 'Space between', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
			],
			'description' => esc_html__( 'Where the buttons sit in their row: Back and Next, and Back and Submit on the last step.', 'refraction' ),
			'selectors' => [ '{{WRAPPER}} .rfb-step-nav, {{WRAPPER}} .rfb-steps-actions' => 'display: flex; flex-wrap: wrap; justify-content: {{VALUE}};' ],
		] );

		foreach ( [ 'back' => [ esc_html__( 'Back', 'refraction' ), 'left' ], 'next' => [ esc_html__( 'Next', 'refraction' ), 'right' ] ] as $which => $spec ) {
			$this->add_control( $which . '_heading_text', [ 'label' => $spec[0], 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
			$this->add_control( $which . '_text', [
				'label' => esc_html__( 'Text', 'refraction' ),
				'type' => Controls_Manager::TEXT,
				'placeholder' => $spec[0],
				'description' => esc_html__( 'Empty: the text in the form settings (the cog).', 'refraction' ),
			] );
			Form_Buttons::controls( $this, $which, self::button( $which ), [ 'position' => $spec[1] ] );
		}

		// The Steps widget's own Submit button (0.105.0), on the last step beside Back.
		$this->add_control( 'submit_heading_text', [ 'label' => esc_html__( 'Submit', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'submit_show', [
			'label' => esc_html__( 'Submit button on the last step', 'refraction' ),
			'type' => Controls_Manager::SWITCHER,
			'default' => 'yes',
			'description' => esc_html__( 'A Submit button widget placed anywhere in the form takes its place.', 'refraction' ),
		] );
		$submit_on = [ 'submit_show' => 'yes' ];
		$this->add_control( 'submit_text', [
			'label' => esc_html__( 'Text', 'refraction' ),
			'type' => Controls_Manager::TEXT,
			'placeholder' => esc_html__( 'Submit', 'refraction' ),
			'description' => esc_html__( 'Empty: the text in the form settings (the cog).', 'refraction' ),
			'condition' => $submit_on,
		] );
		Form_Buttons::controls( $this, 'submit', self::button( 'submit' ), [ 'position' => 'right', 'condition' => $submit_on ] );

		$this->end_controls_section();

		$this->start_controls_section( 'section_style_steps', [ 'label' => esc_html__( 'Step titles', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$this->add_control( 'step_title_tag', [ 'label' => esc_html__( 'HTML Tag', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'h3', 'options' => array_combine( self::TITLE_TAGS, array_map( 'strtoupper', self::TITLE_TAGS ) ) ] );
		$this->add_responsive_control( 'step_head_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors' => [ '{{WRAPPER}} .rfb-step-head' => 'text-align: {{VALUE}};' ],
		] );
		$this->add_control( 'step_title_color', [ 'label' => esc_html__( 'Title color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-step-title' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'step_title_typography', 'selector' => '{{WRAPPER}} .rfb-step-title' ] );
		$this->add_responsive_control( 'step_gap', [ 'label' => esc_html__( 'Space under the title', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 60 ] ], 'selectors' => [ '{{WRAPPER}} .rfb-step-head' => 'margin-bottom: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_control( 'step_desc_color', [ 'label' => esc_html__( 'Description color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => [ '{{WRAPPER}} .rfb-step-head .rfb-description' => 'color: {{VALUE}};' ] ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'step_desc_typography', 'label' => esc_html__( 'Description typography', 'refraction' ), 'selector' => '{{WRAPPER}} .rfb-step-head .rfb-description' ] );
		$this->end_controls_section();

		// Progress on top (0.159.0): where it sits and how the numbered steps look, as variables the script's markup reads.
		$this->register_progress_style();

		// Progress, sidebar and accordion colors (0.98.0), as variables the script's markup reads.
		$this->start_controls_section( 'section_style_progress', [ 'label' => esc_html__( 'Progress and sidebar', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		$var = static fn( string $name ): array => [ '{{WRAPPER}}' => $name . ': {{VALUE}};' ];
		$this->add_control( 'pg_active', [ 'label' => esc_html__( 'Done and current color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-pg-active' ) ] );
		$this->add_control( 'pg_track', [ 'label' => esc_html__( 'Still to do color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-pg-track' ) ] );
		$this->add_control( 'pg_text', [ 'label' => esc_html__( 'Text color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-pg-text' ) ] );
		$this->add_control( 'side_bg', [ 'label' => esc_html__( 'Sidebar background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => $var( '--rfb-side-bg' ), 'condition' => [ 'step_layout' => 'sidebar' ] ] );
		$this->add_responsive_control( 'side_width', [
			'label' => esc_html__( 'Sidebar width', 'refraction' ),
			'type' => Controls_Manager::SLIDER,
			'size_units' => [ 'px', '%' ],
			'range' => [ 'px' => [ 'min' => 160, 'max' => 480 ], '%' => [ 'min' => 15, 'max' => 50 ] ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-side-w: {{SIZE}}{{UNIT}};' ],
			'condition' => [ 'step_layout' => 'sidebar' ],
		] );
		$this->end_controls_section();

		// The sidebar on a phone, where it moves above the step as a row (0.147.0). Values go to variables and classes
		// the phone layout reads, so they only change the phone view.
		$side = [ 'step_layout' => 'sidebar' ];
		$this->start_controls_section( 'section_style_side_phone', [ 'label' => esc_html__( 'Sidebar on phones (on top)', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => $side ] );
		$this->add_control( 'side_m_note', [
			'type' => Controls_Manager::RAW_HTML,
			'raw' => esc_html__( 'On screens up to 767px wide the sidebar moves above the step. These settings change only that view: switch the editor to the phone view to see them.', 'refraction' ),
			'content_classes' => 'refraction-descriptor',
		] );
		$this->add_control( 'side_m_layout', [
			'label' => esc_html__( 'Steps', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'scroll',
			'options' => [
				'scroll' => esc_html__( 'One row that scrolls', 'refraction' ),
				'wrap' => esc_html__( 'Wrap onto more lines', 'refraction' ),
				'fit' => esc_html__( 'Share the width (title under the number)', 'refraction' ),
				'numbers' => esc_html__( 'Numbers, with the current title', 'refraction' ),
			],
			'prefix_class' => 'rfb-sm-',
		] );
		$this->add_control( 'side_m_bar', [
			'label' => esc_html__( 'Scroll bar', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'hide',
			'options' => [ 'hide' => esc_html__( 'Hidden (swipe to scroll)', 'refraction' ), 'show' => esc_html__( 'Shown', 'refraction' ) ],
			'prefix_class' => 'rfb-sm-bar-',
			'condition' => [ 'side_m_layout' => 'scroll' ],
		] );
		$this->add_control( 'side_m_align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-text-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-text-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-text-align-right' ],
			],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-sm-justify: {{VALUE}};' ],
			'condition' => [ 'side_m_layout!' => 'fit' ],
		] );
		$this->add_control( 'side_m_heading', [
			'label' => esc_html__( 'Heading', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'show',
			'options' => [ 'show' => esc_html__( 'Show', 'refraction' ), 'hide' => esc_html__( 'Hide', 'refraction' ) ],
			'prefix_class' => 'rfb-sm-head-',
		] );
		$this->add_control( 'side_m_desc', [
			'label' => esc_html__( 'Step descriptions', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'default' => 'hide',
			'options' => [ 'show' => esc_html__( 'Show', 'refraction' ), 'hide' => esc_html__( 'Hide', 'refraction' ) ],
			'prefix_class' => 'rfb-sm-desc-',
			'condition' => [ 'side_m_layout' => [ 'scroll', 'wrap' ] ],
		] );
		$this->add_control( 'side_m_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'separator' => 'before', 'selectors' => $var( '--rfb-sm-bg' ) ] );
		$this->add_control( 'side_m_current_bg', [ 'label' => esc_html__( 'Current step background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-sm-current-bg' ) ] );
		$this->add_control( 'side_m_border', [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-sm-border' ) ] );
		$px = static fn( string $name, string $label, int $max, array $extra = [] ): array => [
			'label' => $label,
			'type' => Controls_Manager::SLIDER,
			'range' => [ 'px' => [ 'min' => 0, 'max' => $max ] ],
			'selectors' => [ '{{WRAPPER}}' => $name . ': {{SIZE}}px;' ],
		] + $extra;
		$this->add_control( 'side_m_border_width', $px( '--rfb-sm-border-w', esc_html__( 'Border width', 'refraction' ), 8 ) );
		$this->add_control( 'side_m_radius', $px( '--rfb-sm-radius', esc_html__( 'Corner radius', 'refraction' ), 40 ) );
		$this->add_control( 'side_m_padding', [
			'label' => esc_html__( 'Padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px' ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-sm-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'side_m_space', $px( '--rfb-sm-space', esc_html__( 'Space below', 'refraction' ), 80 ) );
		$this->add_control( 'side_m_gap', $px( '--rfb-sm-gap', esc_html__( 'Space between steps', 'refraction' ), 40, [ 'separator' => 'before' ] ) );
		$this->add_control( 'side_m_step_padding', [
			'label' => esc_html__( 'Step padding', 'refraction' ),
			'type' => Controls_Manager::DIMENSIONS,
			'size_units' => [ 'px' ],
			'selectors' => [ '{{WRAPPER}}' => '--rfb-sm-step-pad: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ],
		] );
		$this->add_control( 'side_m_num', $px( '--rfb-sm-num', esc_html__( 'Number size', 'refraction' ), 60 ) );
		$this->add_control( 'side_m_title', $px( '--rfb-sm-title', esc_html__( 'Title size', 'refraction' ), 30 ) );
		$this->add_control( 'side_m_heading_size', $px( '--rfb-sm-heading', esc_html__( 'Heading size', 'refraction' ), 40, [ 'condition' => [ 'side_m_heading' => 'show' ] ] ) );
		$this->end_controls_section();

		$this->start_controls_section( 'section_style_accordion', [ 'label' => esc_html__( 'Accordion', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => [ 'step_layout' => 'accordion' ] ] );
		$this->add_control( 'acc_done', [ 'label' => esc_html__( 'Completed color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-acc-done' ), 'condition' => [ 'step_layout' => 'accordion' ] ] );
		$this->add_control( 'acc_now', [ 'label' => esc_html__( 'In progress color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-acc-now' ), 'condition' => [ 'step_layout' => 'accordion' ] ] );
		$this->end_controls_section();

		// The Button widget's Style tab for Back and for Next (0.99.0).
		$this->start_controls_section( 'section_style_back', [ 'label' => esc_html__( 'Back button', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		Form_Buttons::style_controls( $this, 'back', self::button( 'back' ) );
		$this->end_controls_section();
		$this->start_controls_section( 'section_style_next', [ 'label' => esc_html__( 'Next button', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE ] );
		Form_Buttons::style_controls( $this, 'next', self::button( 'next' ) );
		$this->end_controls_section();
		$this->start_controls_section( 'section_style_submit', [ 'label' => esc_html__( 'Submit button', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => [ 'submit_show' => 'yes' ] ] );
		Form_Buttons::style_controls( $this, 'submit', self::button( 'submit' ) );
		$this->end_controls_section();
	}

	/**
	 * Style > Progress on top (0.159.0): its place in the row (left, center, right, spread out) for Numbered steps, Ring
	 * and Dots, and the Numbered steps' look: numbers, titles (all, the current one, none), colors per state, a box.
	 */
	private function register_progress_style(): void {
		$top = [ 'step_layout' => 'top' ];
		$var = static fn( string $name, string $value = '{{VALUE}}' ): array => [ '{{WRAPPER}}' => $name . ': ' . $value . ';' ];
		$px = static fn( string $name ): array => [ '{{WRAPPER}}' => $name . ': {{SIZE}}{{UNIT}};' ];

		$this->start_controls_section( 'section_style_pg_top', [ 'label' => esc_html__( 'Progress on top', 'refraction' ), 'tab' => Controls_Manager::TAB_STYLE, 'condition' => $top ] );
		$this->add_responsive_control( 'pg_align', [
			'label' => esc_html__( 'Position', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'flex-start' => [ 'title' => esc_html__( 'Left', 'refraction' ), 'icon' => 'rficon-h-align-left' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-h-align-center' ],
				'flex-end' => [ 'title' => esc_html__( 'Right', 'refraction' ), 'icon' => 'rficon-h-align-right' ],
				'space-between' => [ 'title' => esc_html__( 'Justify', 'refraction' ), 'icon' => 'rficon-h-align-stretch' ],
			],
			'selectors' => $var( '--rfb-pg-justify' ),
			'description' => esc_html__( 'For Numbered steps, Ring and Dots. Justify spreads the steps over the whole width.', 'refraction' ),
		] );
		$this->add_responsive_control( 'pg_titles', [
			'label' => esc_html__( 'Step names', 'refraction' ),
			'type' => Controls_Manager::SELECT,
			'options' => [
				'' => esc_html__( 'Default (all)', 'refraction' ),
				'all' => esc_html__( 'All', 'refraction' ),
				'current' => esc_html__( 'The current step only', 'refraction' ),
				'none' => esc_html__( 'None (numbers only)', 'refraction' ),
			],
			'selectors_dictionary' => [ 'all' => '--rfb-pg-title-d: inline; --rfb-pg-title-cur-d: inline;', 'current' => '--rfb-pg-title-d: none; --rfb-pg-title-cur-d: inline;', 'none' => '--rfb-pg-title-d: none; --rfb-pg-title-cur-d: none;' ],
			'selectors' => [ '{{WRAPPER}}' => '{{VALUE}}' ],
			'description' => esc_html__( 'For Numbered steps. On a phone, "The current step only" keeps the row on one line.', 'refraction' ),
		] );
		$this->add_responsive_control( 'pg_gap', [ 'label' => esc_html__( 'Space between steps', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 80 ] ], 'selectors' => $px( '--rfb-pg-gap' ) ] );
		$this->add_responsive_control( 'pg_space', [ 'label' => esc_html__( 'Space under the progress', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 100 ] ], 'selectors' => [ '{{WRAPPER}} .rfb-progress' => 'margin-bottom: {{SIZE}}{{UNIT}};' ] ] );

		$this->add_control( 'pg_num_heading', [ 'label' => esc_html__( 'Numbers', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_responsive_control( 'pg_num_size', [ 'label' => esc_html__( 'Circle size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 16, 'max' => 80 ] ], 'selectors' => $px( '--rfb-pg-num-size' ) ] );
		$this->add_responsive_control( 'pg_num_font', [ 'label' => esc_html__( 'Number size', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 8, 'max' => 40 ] ], 'selectors' => $px( '--rfb-pg-num-font' ) ] );
		$this->add_responsive_control( 'pg_num_radius', [ 'label' => esc_html__( 'Corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'size_units' => [ 'px', '%' ], 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ], '%' => [ 'min' => 0, 'max' => 50 ] ], 'selectors' => $px( '--rfb-pg-num-radius' ) ] );
		$this->add_responsive_control( 'pg_num_gap', [ 'label' => esc_html__( 'Space between number and name', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => $px( '--rfb-pg-num-gap' ) ] );

		$states = [
			'todo' => [ esc_html__( 'To do', 'refraction' ), '' ],
			'cur' => [ esc_html__( 'Current', 'refraction' ), '-cur' ],
			'done' => [ esc_html__( 'Done', 'refraction' ), '-done' ],
		];
		$this->start_controls_tabs( 'pg_state_tabs' );
		foreach ( $states as $key => [ $label, $suffix ] ) {
			$this->start_controls_tab( 'pg_tab_' . $key, [ 'label' => $label ] );
			$this->add_control( 'pg_num_bg_' . $key, [ 'label' => esc_html__( 'Circle color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-pg-num-bg' . $suffix ) ] );
			$this->add_control( 'pg_num_color_' . $key, [ 'label' => esc_html__( 'Number color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-pg-num-color' . $suffix ) ] );
			$this->add_control( 'pg_title_color_' . $key, [ 'label' => esc_html__( 'Name color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => $var( '--rfb-pg-title-color' . $suffix ) ] );
			$this->end_controls_tab();
		}
		$this->end_controls_tabs();

		$this->add_control( 'pg_name_heading', [ 'label' => esc_html__( 'Step names', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_group_control( Group_Control_Typography::get_type(), [ 'name' => 'pg_title_typography', 'selector' => '{{WRAPPER}} .rfb-stepper .rfb-stepper-title' ] );

		$this->add_control( 'pg_box_heading', [ 'label' => esc_html__( 'Box', 'refraction' ), 'type' => Controls_Manager::HEADING, 'separator' => 'before', 'classes' => 'rf-panel-category' ] );
		$this->add_control( 'pg_box_bg', [ 'label' => esc_html__( 'Background', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-progress' => 'background-color: {{VALUE}};' ] ] );
		$this->add_control( 'pg_box_border', [ 'label' => esc_html__( 'Border color', 'refraction' ), 'type' => Controls_Manager::COLOR, 'selectors' => [ '{{WRAPPER}} .rfb-progress' => 'border: 1px solid {{VALUE}};' ] ] );
		$this->add_responsive_control( 'pg_box_radius', [ 'label' => esc_html__( 'Corners', 'refraction' ), 'type' => Controls_Manager::SLIDER, 'range' => [ 'px' => [ 'min' => 0, 'max' => 40 ] ], 'selectors' => [ '{{WRAPPER}} .rfb-progress' => 'border-radius: {{SIZE}}{{UNIT}};' ] ] );
		$this->add_responsive_control( 'pg_box_padding', [ 'label' => esc_html__( 'Padding', 'refraction' ), 'type' => Controls_Manager::DIMENSIONS, 'size_units' => [ 'px', 'em' ], 'selectors' => [ '{{WRAPPER}} .rfb-progress' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};' ] ] );
		$this->end_controls_section();
	}

	/**
	 * Whether this widget prints its own Submit button (0.105.0): switched on, and no other submit button in the form (a
	 * Submit button widget, or a button set to submit like the event form's), so a form never gets two.
	 */
	private function has_own_submit( array $settings ): bool {
		if ( 'yes' !== ( $settings['submit_show'] ?? 'yes' ) ) {
			return false;
		}

		$document = Plugin::$instance->documents->get_current();
		$elements = $document ? (array) $document->get_elements_data() : (array) $this->get_data( 'elements' );

		return ! Editor_Forms::has_submit( $elements, false );
	}

	/** The form's own submit text (the cog), else "Submit". */
	private static function form_submit_text(): string {
		$document = Plugin::$instance->documents->get_current();
		$text = $document ? trim( (string) $document->get_settings( 'rfb_submit_text' ) ) : '';

		return '' !== $text ? $text : __( 'Submit', 'refraction' );
	}

	protected function render() {
		$steps = array_values( (array) $this->get_settings_for_display( 'steps' ) );

		// The script builds Back and Next: it takes their icons, places and animations from here.
		$settings = $this->get_settings_for_display();
		$buttons = '';

		foreach ( [ 'back', 'next' ] as $which ) {
			$buttons .= ' data-rfb-' . $which . '-icon="' . esc_attr( Form_Buttons::icon( $settings, $which ) ) . '"';
			$buttons .= ' data-rfb-' . $which . '-place="' . esc_attr( 'right' === ( $settings[ $which . '_icon_position' ] ?? ( 'next' === $which ? 'right' : 'left' ) ) ? 'right' : 'left' ) . '"';
			$buttons .= ' data-rfb-' . $which . '-class="' . esc_attr( trim( 'rfb-from-' . $this->get_id() . Form_Buttons::classes( $settings, $which ) ) ) . '"';
			$text = trim( (string) ( $settings[ $which . '_text' ] ?? '' ) );
			$buttons .= '' !== $text ? ' data-rfb-' . $which . '-text="' . esc_attr( $text ) . '"' : '';
			$id = sanitize_html_class( (string) ( $settings[ $which . '_css_id' ] ?? '' ) );
			$buttons .= '' !== $id ? ' data-rfb-' . $which . '-id="' . esc_attr( $id ) . '"' : '';
		}

		// Layout and progress (0.98.0), read by the script.
		$layout = in_array( $settings['step_layout'] ?? 'top', [ 'top', 'sidebar', 'accordion' ], true ) ? $settings['step_layout'] : 'top';
		$buttons .= ' data-rfb-layout="' . esc_attr( $layout ) . '"';
		$buttons .= '' !== (string) ( $settings['step_progress'] ?? '' ) ? ' data-rfb-progress-style="' . esc_attr( sanitize_key( $settings['step_progress'] ) ) . '"' : '';
		$buttons .= 'yes' === ( $settings['step_counter'] ?? '' ) ? ' data-rfb-counter' : '';
		$animation = (string) ( $settings['step_animation'] ?? '' );
		$buttons .= self::animation_attributes( $settings );
		$buttons .= '' !== trim( (string) ( $settings['side_heading'] ?? '' ) ) ? ' data-rfb-side-heading="' . esc_attr( $settings['side_heading'] ) . '"' : '';

		$buttons .= 'yes' === ( $settings['auto_next'] ?? '' ) ? ' data-rfb-auto-next' : '';
		$buttons .= 'yes' === ( $settings['keep_answers'] ?? '' ) ? ' data-rfb-keep' : '';
		$tag = in_array( $settings['step_title_tag'] ?? 'h3', self::TITLE_TAGS, true ) ? $settings['step_title_tag'] : 'h3';

		echo '<div class="rfb-steps rfb-layout-' . esc_attr( $layout ) . '" data-rfb-steps' . $buttons . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.

		foreach ( $steps as $i => $step ) {
			$title = (string) ( $step['step_title'] ?? '' );
			$description = (string) ( $step['step_description'] ?? '' );
			$icon = ! empty( $step['step_icon']['value'] ) ? (string) Icons_Manager::try_get_icon_html( $step['step_icon'], [ 'aria-hidden' => 'true' ] ) : '';
			echo '<section class="rfb-step" data-rfb-step data-rfb-title="' . esc_attr( $title ) . '" data-rfb-description="' . esc_attr( $description ) . '" data-rfb-icon="' . esc_attr( $icon ) . '"><div class="rfb-step-head rfb-t-step"><' . $tag . ' class="rfb-step-title">' . esc_html( $title ) . '</' . $tag . '>' . ( '' !== $description ? '<p class="rfb-description">' . esc_html( $description ) . '</p>' : '' ) . '</div>';

			// A step only for some answers (0.200.0): its content carries the rule, so the script turns its fields off, and the
			// steps leave out a step whose content is hidden (frontend.js initSteps).
			$rule = Editor_Forms::step_rule( (array) $step, $i, count( $steps ) );
			echo $rule ? '<div class="rfb-step-if" data-rfb-cond="' . esc_attr( (string) wp_json_encode( $rule ) ) . '">' : '';
			$this->print_child( $i );
			echo $rule ? '</div>' : '';

			// The Submit button in the last step: the script puts Back beside it there and shows it on that step only.
			if ( count( $steps ) - 1 === $i && $this->has_own_submit( $settings ) ) {
				$text = trim( (string) ( $settings['submit_text'] ?? '' ) );
				$text = '' !== $text ? $text : self::form_submit_text();
				echo '<div class="rfb-actions rfb-steps-actions"><button type="submit"' . Form_Buttons::id_attribute( $settings, 'submit' ) . ' class="rfb-btn rfb-btn-primary rfb-submit rfb-steps-submit rfb-from-' . esc_attr( $this->get_id() ) . esc_attr( Form_Buttons::classes( $settings, 'submit' ) ) . '">' . Form_Buttons::inner( $settings, 'submit', $text ) . '</button></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Built from escaped parts.
			}

			echo '</section>';
		}

		echo '</div>';
	}

	/**
	 * The editor's preview: each step's slot, and on the box everything the script needs to draw the chosen layout as on
	 * the site (0.100.0): layout, progress, "Step 1/6", the sidebar heading, each step's description and icon, Back and
	 * Next with their icons, places, classes, texts and IDs, and the steps' texts.
	 */
	protected function content_template() {
		?>
		<#
		var rfbIcon = function( icon ) {
			var out = icon && icon.value ? refraction.helpers.renderIcon( view, icon, { 'aria-hidden': true }, 'i', 'object' ) : null;
			return out && out.rendered ? out.value : '';
		};
		var rfbMeta = _.map( settings.steps, function( step ) {
			return { title: step.step_title || '', description: step.step_description || '', icon: rfbIcon( step.step_icon ) };
		} );
		var rfbLayout = _.contains( [ 'top', 'sidebar', 'accordion' ], settings.step_layout ) ? settings.step_layout : 'top';
		var rfbTag = _.contains( <?php echo wp_json_encode( self::TITLE_TAGS ); ?>, settings.step_title_tag ) ? settings.step_title_tag : 'h3';
		var rfbOps = <?php echo wp_json_encode( Conditions::operators() ); ?>;
		var rfbOnlyWhen = <?php echo wp_json_encode( /* translators: %s: a rule, such as "service is Tour". */ __( 'Shows only when %s', 'refraction' ) ); ?>;
		var rfbButtons = '';
		_.each( [ 'back', 'next', 'submit' ], function( which ) {
			var icon = rfbIcon( settings[ which + '_icon' ] );
			var classes = [ 'rfb-from-' + view.getID() ];
			if ( icon ) { classes.push( 'has-icon' ); }
			if ( settings[ which + '_button_type' ] ) { classes.push( 'rfb-type-' + settings[ which + '_button_type' ] ); }
			if ( settings[ which + '_size' ] ) { classes.push( 'rfb-size-' + settings[ which + '_size' ] ); }
			if ( settings[ which + '_hover_animation' ] && 'none' !== settings[ which + '_hover_animation' ] ) { classes.push( 'refraction-animation-' + settings[ which + '_hover_animation' ] ); }
			rfbButtons += ' data-rfb-' + which + '-icon="' + _.escape( icon ? '<span class="rfb-btn-icon" aria-hidden="true">' + icon + '</span>' : '' ) + '"';
			rfbButtons += ' data-rfb-' + which + '-place="' + ( 'right' === ( settings[ which + '_icon_position' ] || ( 'next' === which ? 'right' : 'left' ) ) ? 'right' : 'left' ) + '"';
			rfbButtons += ' data-rfb-' + which + '-class="' + _.escape( classes.join( ' ' ) ) + '"';
			rfbButtons += ' data-rfb-' + which + '-text="' + _.escape( settings[ which + '_text' ] || '' ) + '"';
			rfbButtons += ' data-rfb-' + which + '-id="' + _.escape( settings[ which + '_css_id' ] || '' ) + '"';
		} );
		#>
		<div class="rfb-steps rfb-steps-editor rfb-layout-{{ rfbLayout }}" data-rfb-steps-preview data-rfb-layout="{{ rfbLayout }}" data-rfb-progress-style="{{ 'accordion' === rfbLayout ? '' : ( settings.step_progress || '' ) }}"<# if ( 'yes' === settings.step_counter && 'accordion' !== rfbLayout ) { #> data-rfb-counter<# } #> data-rfb-side-heading="{{ settings.side_heading || '' }}"<# if ( 'yes' === settings.submit_show ) { #> data-rfb-submit-show<# } #><# if ( settings.step_animation ) { var rfbSize = function( key, fallback ) { return settings[ key ] && '' !== settings[ key ].size && undefined !== settings[ key ].size ? settings[ key ].size : fallback; }; #> data-rfb-anim="{{ settings.step_animation }}" data-rfb-anim-ms="{{ rfbSize( 'step_animation_ms', 350 ) }}" data-rfb-anim-delay="{{ rfbSize( 'step_animation_delay', 0 ) }}" data-rfb-anim-ease="{{ settings.step_animation_ease || 'smooth' }}" data-rfb-anim-distance="{{ rfbSize( 'step_animation_distance', 48 ) }}" data-rfb-anim-stagger="{{ rfbSize( 'step_animation_stagger', 0 ) }}"<# } #> data-rfb-meta="{{ JSON.stringify( rfbMeta ) }}" data-rfb-i18n="<?php echo esc_attr( (string) wp_json_encode( Shortcodes::step_i18n() ) ); ?>"{{{ rfbButtons }}}>
			<# _.each( settings.steps, function( step, index ) { #>
			<div class="rfb-step-slot">
				<div class="rfb-step-head rfb-t-step"><span class="rfb-step-number">{{{ index + 1 }}}</span><{{{ rfbTag }}} class="rfb-step-title">{{ step.step_title }}</{{{ rfbTag }}}><# if ( step.step_description ) { #><p class="rfb-description">{{ step.step_description }}</p><# } #></div>
				<# if ( 'yes' === step.step_if && step.step_if_field && index < settings.steps.length - 1 ) { #><p class="rfb-step-if-note">{{ rfbOnlyWhen.replace( '%s', [ step.step_if_field, rfbOps[ step.step_if_op || 'equals' ], _.contains( [ 'empty', 'not_empty' ], step.step_if_op ) ? '' : step.step_if_value ].join( ' ' ).trim() ) }}</p><# } #>
			</div>
			<# } ); #>
		</div>
		<?php
	}
}
