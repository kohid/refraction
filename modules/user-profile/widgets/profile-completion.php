<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Repeater;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Profile Completion: what the person has filled in and what is left, with a link to fill it in. */
class Profile_Completion extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-completion';
	}

	public function get_title() {
		return esc_html__( 'Profile Completion', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-skill-bar';
	}

	public function get_keywords() {
		return [ 'profile', 'complete', 'progress', 'checklist', 'onboarding', 'account' ];
	}

	protected function register_controls() {
		$this->content_section( 'section_steps', esc_html__( 'What To Fill In', 'refraction' ) );
		$row = new Repeater();
		$row->add_control( 'field', [ 'label' => esc_html__( 'Detail', 'refraction' ), 'type' => Controls_Manager::SELECT, 'default' => 'phone', 'options' => [ 'photo' => esc_html__( 'Photo', 'refraction' ) ] + Fields::choices() ] );
		$row->add_control( 'label', [ 'label' => esc_html__( 'Text', 'refraction' ), 'type' => Controls_Manager::TEXT, 'label_block' => true ] );
		$row->add_control( 'link', [ 'label' => esc_html__( 'Where to fill it in', 'refraction' ), 'type' => Controls_Manager::URL, 'options' => false, 'description' => esc_html__( 'Empty: the profile widget on this page that has it.', 'refraction' ) ] );
		$this->add_control( 'steps', [
			'label' => esc_html__( 'Steps', 'refraction' ),
			'type' => Controls_Manager::REPEATER,
			'fields' => $row->get_controls(),
			'title_field' => '{{{ label || ( field.charAt( 0 ).toUpperCase() + field.slice( 1 ).replace( /_/g, " " ) ) }}}',
			'default' => [
				[ 'field' => 'photo', 'label' => esc_html__( 'Add a photo', 'refraction' ) ],
				[ 'field' => 'first_name', 'label' => esc_html__( 'Tell us your name', 'refraction' ) ],
				[ 'field' => 'phone', 'label' => esc_html__( 'Add a phone number', 'refraction' ) ],
				[ 'field' => 'address', 'label' => esc_html__( 'Add your address', 'refraction' ) ],
			],
		] );
		$this->words( 'count', esc_html__( 'Progress text', 'refraction' ), esc_html__( '{done} of {total} done', 'refraction' ), [ 'separator' => 'before' ] );
		$this->choose( 'finished', esc_html__( 'When everything is done', 'refraction' ), [
			'keep' => esc_html__( 'Keep showing it', 'refraction' ),
			'hide' => esc_html__( 'Hide the widget', 'refraction' ),
		], 'hide', [ 'description' => esc_html__( 'Edit Mode always shows it.', 'refraction' ) ] );
		$this->end_section();
		$this->heading_content( esc_html__( 'Complete your profile', 'refraction' ), 'h3' );
		$this->shared_content();

		$this->style_section( 'section_style_layout', esc_html__( 'Progress And Steps', 'refraction' ) );
		$this->choose( 'look', esc_html__( 'Progress', 'refraction' ), [
			'pieces' => esc_html__( 'A piece for each step', 'refraction' ),
			'bar' => esc_html__( 'Bar', 'refraction' ),
			'ring' => esc_html__( 'Ring', 'refraction' ),
			'none' => esc_html__( 'Text only', 'refraction' ),
		], 'pieces' );
		$this->size( 'thick', esc_html__( 'Thickness', 'refraction' ), '--rf-pf-thick', 2, 24, [ 'condition' => [ 'look!' => 'none' ] ] );
		$this->color( 'track', esc_html__( 'Not done yet', 'refraction' ), [ self::ROOT => '--rf-pf-track: {{VALUE}};' ], [ 'condition' => [ 'look!' => 'none' ] ] );
		$this->toggle( 'show_steps', esc_html__( 'List the steps', 'refraction' ) );
		$this->type_style( 'count', esc_html__( 'Progress text', 'refraction' ), self::ROOT . ' .rf-pf-count' );
		$this->type_style( 'step', esc_html__( 'Steps', 'refraction' ), self::ROOT . ' .rf-pf-steps', [ 'show_steps' => 'yes' ] );
		$this->end_section();
		$this->heading_style();
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$steps = [];

		foreach ( (array) $settings['steps'] as $row ) {
			$key = (string) ( $row['field'] ?? '' );
			$field = 'photo' === $key ? [ 'label' => __( 'Photo', 'refraction' ) ] : Fields::get( $key );

			if ( $field ) {
				$steps[ $key ] = [ '' !== trim( (string) $row['label'] ) ? $row['label'] : $field['label'], (string) ( $row['link']['url'] ?? '' ), Fields::is_filled( $user, $key ) ];
			}
		}

		$total = count( $steps );
		$done = count( array_filter( array_column( $steps, 2 ) ) );

		if ( ! $total ) {
			return $editor ? '<p class="rf-pf-out">' . esc_html__( 'Add a step to show here.', 'refraction' ) . '</p>' : '';
		}

		$hide = 'hide' === $settings['finished'] && ! $editor;
		$list = '';
		$pieces = '';

		foreach ( $steps as $key => list( $label, $link, $filled ) ) {
			$list .= '<li data-key="' . esc_attr( $key ) . '"' . ( $filled ? ' class="is-done"' : '' ) . '><span class="rf-pf-steps__mark">' . View::icon( 'check' ) . '</span><a href="' . esc_url( '' !== $link ? $link : '#' ) . '"' . ( '' === $link ? ' data-rf-pf-go' : '' ) . '>' . esc_html( $label ) . '</a><span class="rf-pf-sr rf-pf-steps__done">' . esc_html__( 'Done', 'refraction' ) . '</span></li>';
			$pieces .= '<span data-key="' . esc_attr( $key ) . '"' . ( $filled ? ' class="is-done"' : '' ) . '></span>';
		}

		$count = '<p class="rf-pf-count">' . View::fill( esc_html( $settings['count'] ), [ 'done' => (string) $done, 'total' => (string) $total ] ) . '</p>';
		$meters = [
			'pieces' => '<div class="rf-pf-pieces" aria-hidden="true">' . $pieces . '</div>',
			'bar' => '<div class="rf-pf-bar" aria-hidden="true"><span></span></div>',
			'ring' => '<svg class="rf-pf-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" pathLength="100"/><circle class="is-value" cx="50" cy="50" r="42" pathLength="100"/></svg>',
		];

		return '<div class="rf-pf-complete is-' . esc_attr( $settings['look'] ) . '" style="--rf-pf-done:' . esc_attr( round( $done / $total, 4 ) ) . '"' . ( $hide && $done === $total ? ' hidden' : '' ) . '>'
			. '<div class="rf-pf-complete__head">' . $this->title( $settings, $user ) . $count . ( $meters[ $settings['look'] ] ?? '' ) . '</div>'
			. ( 'yes' === $settings['show_steps'] ? '<ul class="rf-pf-steps">' . $list . '</ul>' : '' ) . '</div>';
	}
}
