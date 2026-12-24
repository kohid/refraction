<?php
namespace Refraction\Modules\UserProfile\Widgets;

use Refraction\Controls_Manager;
use Refraction\Includes\Widgets\Parts\Part_Render;
use Refraction\Modules\UserProfile\Base\Profile_Widget;
use Refraction\Modules\UserProfile\Classes\Activity;
use Refraction\Modules\UserProfile\Classes\View;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** My Activity: the person's own bookings, requests, orders, messages and comments on this site, newest first. */
class Profile_Activity extends Profile_Widget {

	public function get_name() {
		return 'refraction-profile-activity';
	}

	public function get_title() {
		return esc_html__( 'My Activity', 'refraction' );
	}

	public function get_icon() {
		return 'rficon-history';
	}

	public function get_keywords() {
		return [ 'bookings', 'orders', 'history', 'appointments', 'messages', 'profile', 'account' ];
	}

	protected function register_controls() {
		$sources = Activity::sources();
		$this->content_section( 'section_list', esc_html__( 'List', 'refraction' ) );
		$this->add_control( 'sources', [
			'label' => esc_html__( 'Show', 'refraction' ),
			'type' => Controls_Manager::SELECT2,
			'multiple' => true,
			'label_block' => true,
			'options' => $sources,
			'default' => array_keys( $sources ),
			'description' => esc_html__( 'Only what this person did while signed in. Nobody sees anyone else\'s.', 'refraction' ),
		] );
		$this->add_control( 'limit', [ 'label' => esc_html__( 'How many', 'refraction' ), 'type' => Controls_Manager::NUMBER, 'min' => 1, 'max' => 50, 'default' => 6 ] );
		foreach ( [
			'show_icon' => esc_html__( 'Icon', 'refraction' ),
			'show_date' => esc_html__( 'Date', 'refraction' ),
			'show_note' => esc_html__( 'Details', 'refraction' ),
			'show_status' => esc_html__( 'Status', 'refraction' ),
			'show_amount' => esc_html__( 'Amount', 'refraction' ),
		] as $id => $label ) {
			$this->toggle( $id, $label );
		}
		$this->group( 'empty', esc_html__( 'When there is nothing yet', 'refraction' ) );
		$this->words( 'empty_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'Nothing here yet. What you book or order while signed in shows up here.', 'refraction' ) );
		$this->toggle( 'empty_btn', esc_html__( 'Button', 'refraction' ), '' );
		$this->toggle( 'empty_preview', esc_html__( 'Show it in Edit Mode', 'refraction' ), '' );
		$this->end_section();
		$this->heading_content( esc_html__( 'My activity', 'refraction' ), 'h3' );
		$this->button_part( 'btn', esc_html__( 'Book now', 'refraction' ), [ 'label' => esc_html__( 'Button When Empty', 'refraction' ), 'which' => 'content', 'condition' => [ 'empty_btn' => 'yes' ] ] );
		$this->shared_content();

		$this->style_section( 'section_style_layout', esc_html__( 'List', 'refraction' ) );
		$this->choose( 'look', esc_html__( 'Look', 'refraction' ), [ 'lines' => esc_html__( 'Lines', 'refraction' ), 'cards' => esc_html__( 'A box for each', 'refraction' ) ], 'lines' );
		$this->size( 'row_gap', esc_html__( 'Space between rows', 'refraction' ), '--rf-pf-row-gap', 0, 40 );
		$this->type_style( 'name', esc_html__( 'Names', 'refraction' ), self::ROOT . ' .rf-pf-act__name' );
		$this->type_style( 'note', esc_html__( 'Date and details', 'refraction' ), self::ROOT . ' .rf-pf-act__note' );
		$this->group( 'status_colors', esc_html__( 'Status colors', 'refraction' ) );
		$this->color( 'tone_good', esc_html__( 'Done, paid', 'refraction' ), [ self::ROOT => '--rf-pf-good: {{VALUE}};' ] );
		$this->color( 'tone_wait', esc_html__( 'Waiting', 'refraction' ), [ self::ROOT => '--rf-pf-wait: {{VALUE}};' ] );
		$this->color( 'tone_bad', esc_html__( 'Cancelled', 'refraction' ), [ self::ROOT => '--rf-pf-bad: {{VALUE}};' ] );
		$this->end_section();
		$this->heading_style();
		$this->button_part( 'btn', '', [ 'label' => esc_html__( 'Button When Empty', 'refraction' ), 'which' => 'style', 'condition' => [ 'empty_btn' => 'yes' ] ] );
		$this->shared_style();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$sources = (array) $settings['sources'];
		$entries = Activity::of( $user->ID, $sources, max( 1, min( 50, (int) $settings['limit'] ) ) );

		if ( $editor ) {
			$entries = 'yes' === $settings['empty_preview'] ? [] : ( $entries ? $entries : array_slice( Activity::samples( array_intersect( $sources, array_keys( Activity::sources() ) ) ), 0, (int) $settings['limit'] ) );
		}

		$title = $this->title( $settings, $user );

		if ( ! $entries ) {
			return $title . '<div class="rf-pf-empty"><p>' . esc_html( $settings['empty_text'] ) . '</p>' . ( 'yes' === $settings['empty_btn'] ? Part_Render::html( $this, 'button', 'btn', $settings ) : '' ) . '</div>';
		}

		$rows = '';

		foreach ( $entries as $entry ) {
			$name = esc_html( $entry['title'] );
			$note = [];

			if ( 'yes' === $settings['show_date'] ) {
				$note[] = '<time datetime="' . esc_attr( gmdate( 'c', $entry['time'] ) ) . '">' . esc_html( wp_date( get_option( 'date_format' ), $entry['time'] ) ) . '</time>';
			}

			if ( 'yes' === $settings['show_note'] && '' !== $entry['note'] ) {
				$note[] = '<span>' . esc_html( $entry['note'] ) . '</span>';
			}

			$rows .= '<li class="rf-pf-act__row">'
				. ( 'yes' === $settings['show_icon'] ? '<span class="rf-pf-act__icon">' . View::icon( $entry['source'] ) . '</span>' : '' )
				. '<span class="rf-pf-act__text"><span class="rf-pf-act__name">' . ( '' !== $entry['url'] ? '<a href="' . esc_url( $entry['url'] ) . '">' . $name . '</a>' : $name ) . '</span>'
				. ( $note ? '<span class="rf-pf-act__note">' . implode( '', $note ) . '</span>' : '' ) . '</span>'
				. ( 'yes' === $settings['show_amount'] && '' !== $entry['amount'] ? '<span class="rf-pf-act__amount">' . wp_kses_post( $entry['amount'] ) . '</span>' : '' )
				. ( 'yes' === $settings['show_status'] && '' !== $entry['status'] ? '<span class="rf-pf-badge is-' . esc_attr( $entry['tone'] ) . '">' . esc_html( $entry['status'] ) . '</span>' : '' ) . '</li>';
		}

		return $title . '<ul class="rf-pf-act is-' . esc_attr( $settings['look'] ) . '">' . $rows . '</ul>';
	}
}
