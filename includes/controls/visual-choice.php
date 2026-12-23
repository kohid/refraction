<?php
namespace Refraction;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction Visual Choice control.
 *
 * This control extends the base Choose control allowing the user to choose between options represented by SVG or Image.
 *
 * For long lists (0.204.0-foundation.8): `group` on an option puts a heading above the first one of that group, `names`
 * writes each option's title under its picture, and `scroll` keeps the list to one screen (it opens at the chosen one).
 *
 * @since 3.28.0
 */
class Control_Visual_Choice extends Base_Data_Control {

	public function get_type() {
		return 'visual_choice';
	}

	public function content_template() {
		$control_uid_input_type = '{{value}}';
		?>
		<div class="refraction-control-field">
			<label class="refraction-control-title">{{{ data.label }}}</label>
			<div class="refraction-control-input-wrapper">
				<div class="refraction-visual-choice-choices<# if ( data.scroll ) { #> is-scroll<# } #><# if ( data.names ) { #> has-names<# } #>" style="--refraction-visual-choice-columns: {{ data.columns }};">
					<#
					var group = '';
					_.each( data.options, function( options, value ) {
						choiceType = options.type || 'image';
						if ( options.group && options.group !== group ) {
							group = options.group;
					#>
					<div class="refraction-visual-choice-group">{{{ group }}}</div>
					<# } #>
					<div class="refraction-visual-choice-element refraction-visual-choice-element-{{ choiceType }}" style="--refraction-visual-choice-span: {{ data.toggle ? '1' : '0' }};">
						<input id="<?php $this->print_control_uid( $control_uid_input_type ); ?>" type="radio" name="refraction-visual-choice-{{ data.name }}-{{ data._cid }}" value="{{ value }}" class="refraction-screen-only">
						<label class="refraction-visual-choice-label tooltip-target" for="<?php $this->print_control_uid( $control_uid_input_type ); ?>" data-tooltip="{{ options.title }}">
							<#
							switch ( choiceType ) {
								case 'button':
									#>
									<div class="refraction-button">{{{ options.title }}}</div>
									<#
									break;
								case 'image':
								default:
									#>
									<img src="{{ options.image }}" aria-hidden="true" alt="{{ options.title }}" data-hover="{{ value }}" />
									<span class="<# if ( data.names ) { #>refraction-visual-choice-name<# } else { #>refraction-screen-only<# } #>">{{{ options.title }}}</span>
									<#
							};
							#>
						</label>
					</div>
					<# } ); #>
				</div>
			</div>
		</div>

		<# if ( data.description ) { #>
			<div class="refraction-control-field-description">{{{ data.description }}}</div>
		<# } #>
		<?php
	}

	protected function get_default_settings() {
		return [
			'options' => [],
			'toggle' => true,
			'columns' => 1,
			'names' => false,
			'scroll' => false,
		];
	}
}
