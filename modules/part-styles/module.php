<?php
namespace Refraction\Modules\PartStyles;

use Refraction\Controls_Manager;
use Refraction\Core\Base\Module as Base_Module;
use Refraction\Includes\Widgets\Parts\Part_Style;
use Refraction\Modules\PartStyles\Classes\Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Part styles (0.204.0): the style settings the small parts of a widget were missing (corners, border, colors, font),
 * added to the Style section the part belongs to, or to a section of their own right after it. Classes\Parts lists them.
 */
class Module extends Base_Module {

	public function get_name() {
		return 'part-styles';
	}

	public function __construct() {
		parent::__construct();

		add_action( 'refraction/element/before_section_end', [ $this, 'in_section' ], 10, 2 );
		add_action( 'refraction/element/after_section_end', [ $this, 'after_section' ], 10, 2 );
	}

	/** @param \Refraction\Controls_Stack $element The widget; $section the id of the section about to end. */
	public function in_section( $element, $section ): void {
		foreach ( Parts::of( $element->get_name() )[ $section ] ?? [] as $id => $part ) {
			self::add( $element, $id, $part );
		}
	}

	/** Sections of their own: a key `after:<section>` with a `label`, its `parts` and perhaps a `condition`. */
	public function after_section( $element, $section ): void {
		foreach ( Parts::of( $element->get_name() )[ 'after:' . $section ] ?? [] as $id => $new ) {
			$element->start_controls_section( 'section_rfs_' . $id, [ 'label' => $new['label'], 'tab' => Controls_Manager::TAB_STYLE ] + array_intersect_key( $new, [ 'condition' => 1 ] ) );

			foreach ( $new['parts'] as $part_id => $part ) {
				self::add( $element, $part_id, $part );
			}

			$element->end_controls_section();
		}
	}

	private static function add( $element, string $id, array $part ): void {
		[ $label, $selectors, $what ] = $part;

		$selector = implode( ', ', array_map( static fn( $one ) => '{{WRAPPER}} ' . trim( $one ), explode( ',', $selectors ) ) );
		Part_Style::add( $element, 'rfs_' . $id, $selector, $what, [ 'heading' => $label ] + ( $part[3] ?? [] ) );
	}
}
