<?php
namespace Refraction\Modules\UserProfile\Base;

use Refraction\Controls_Manager;
use Refraction\Icons_Manager;
use Refraction\Modules\UserProfile\Classes\Fields;
use Refraction\Modules\UserProfile\Classes\Info;
use Refraction\Modules\UserProfile\Classes\View;
use Refraction\Modules\UserProfile\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The User Details widgets (0.204.0): one widget for each piece of a person's information, so a page can put each where
 * its design wants it. All have the same layouts and color styles; a widget says what it shows (source()) and which
 * fields change it (fields()). It is changed with a pencil of its own, with the page's Edit Profile Button, or not.
 */
abstract class User_Info extends Profile_Widget {

	const FACT = self::ROOT . ' .rf-uf';

	/** The account's own detail this widget is about ('' it says itself what it shows). */
	const FIELD = '';

	/** Name, icon (Font Awesome) and starting layout. */
	abstract protected function about(): array;

	public function get_categories() {
		return [ Module::DETAILS ];
	}

	public function get_keywords() {
		return [ 'user', 'profile', 'member', 'account', 'detail', $this->about()['label'] ];
	}

	protected function kind(): string {
		return 'info';
	}

	/** The widget's own settings, first in the panel. */
	protected function own_controls(): void {}

	/** What can be pressed: '' nothing, or the name of what a link on this detail does. */
	protected function act_label(): string {
		return '';
	}

	/** What to show: a config of Info::draw(). */
	protected function source( array $settings ): array {
		return [ 'kind' => 'field', 'field' => current( $this->fields( $settings ) ) ];
	}

	/** Fields that change it, by key; none: it can not be changed. */
	protected function fields( array $settings ): array {
		return '' !== static::FIELD ? self::own_fields( [ static::FIELD ], $settings, (string) ( $settings['label'] ?? '' ) ) : [];
	}

	protected static function own_fields( array $keys, array $settings, string $label = '' ): array {
		// A state is not part of every address.
		return Fields::rows( array_map( static fn( string $key ): array => [ 'field' => $key, 'label' => $label, 'required' => 'state' === $key && count( $keys ) > 1 ? '' : ( $settings['required'] ?? '' ) ], $keys ) );
	}

	/** Whether this kind of detail can ever be changed, for the settings. */
	protected function can_change(): bool {
		return '' !== static::FIELD;
	}

	protected function register_controls() {
		$about = $this->about();

		$this->content_section( 'section_info', $this->get_title() );
		$this->own_controls();
		$this->label_control( $about['label'] );
		$this->add_control( 'icon', [ 'label' => esc_html__( 'Icon', 'refraction' ), 'type' => Controls_Manager::ICONS, 'default' => [ 'value' => 'fas fa-' . $about['icon'], 'library' => 'fa-solid' ] ] );
		$this->words( 'before', esc_html__( 'Text before', 'refraction' ) );
		$this->words( 'after', esc_html__( 'Text after', 'refraction' ) );
		$act = $this->act_label();
		$this->choose( 'link', esc_html__( 'Link', 'refraction' ), [ '' => esc_html__( 'None', 'refraction' ) ] + ( '' !== $act ? [ 'act' => $act ] : [] ) + [ 'to' => esc_html__( 'A page I choose', 'refraction' ) ], 'website' === static::FIELD ? 'act' : '' );
		$this->add_control( 'link_to', [ 'label' => esc_html__( 'Page', 'refraction' ), 'type' => Controls_Manager::URL, 'options' => false, 'condition' => [ 'link' => 'to' ] ] );
		$this->toggle( 'copy', esc_html__( 'Copy button', 'refraction' ), '' );
		$this->end_section();

		if ( $this->can_change() ) {
			$this->content_section( 'section_changing', esc_html__( 'Changing It', 'refraction' ) );
			$this->choose( 'editing', esc_html__( 'How', 'refraction' ), [
				'page' => esc_html__( 'With the Edit Profile Button', 'refraction' ),
				'pencil' => esc_html__( 'With a pencil beside it', 'refraction' ),
				'both' => esc_html__( 'With both', 'refraction' ),
				'never' => esc_html__( 'They can only read it', 'refraction' ),
			], 'page', [ 'label_block' => true, 'description' => esc_html__( 'The Edit Profile Button is a widget: put one on the page and it opens all its details at once.', 'refraction' ) ] );
			$change = [ 'condition' => [ 'editing!' => 'never' ] ];
			$this->toggle( 'required', esc_html__( 'Required', 'refraction' ), '', $change );
			$this->toggle( 'preview_form', esc_html__( 'Show the form in Edit Mode', 'refraction' ), '', $change );
			$this->end_section();

			$this->content_section( 'section_none', esc_html__( 'Without An Answer', 'refraction' ) );
			$this->choose( 'empty', esc_html__( 'Show', 'refraction' ), [ 'text' => esc_html__( 'A line of text', 'refraction' ), 'hide' => esc_html__( 'Nothing', 'refraction' ) ], 'text', [ 'description' => esc_html__( 'With a pencil it always shows, so they can add it.', 'refraction' ) ] );
			$this->words( 'empty_text', esc_html__( 'Text', 'refraction' ), esc_html__( 'Not added yet', 'refraction' ) );
			$this->toggle( 'empty_preview', esc_html__( 'Show it in Edit Mode', 'refraction' ), '', [ 'description' => esc_html__( 'Edit Mode shows an example when you have not filled this in yourself.', 'refraction' ) ] );
			$this->end_section();
		}

		// A page has many of these: one line to sign in for each would be too many.
		$this->shared_content( 'nothing' );
		$this->layout_style( $about['look'] ?? 'icon' );

		if ( $this->can_change() ) {
			$this->input_style( [ 'editing!' => 'never' ] );
		}

		$this->shared_style();
	}

	protected function label_control( string $label ): void {
		$this->words( 'label', esc_html__( 'Label', 'refraction' ), $label );
	}

	private function layout_style( string $look ): void {
		$this->style_section( 'section_style_layout', esc_html__( 'Layout', 'refraction' ) );
		$this->choose( 'look', esc_html__( 'Layout', 'refraction' ), [
			'plain' => esc_html__( 'Only the answer', 'refraction' ),
			'stack' => esc_html__( 'Label above', 'refraction' ),
			'under' => esc_html__( 'Label under', 'refraction' ),
			'line' => esc_html__( 'Line, label beside', 'refraction' ),
			'icon' => esc_html__( 'Icon tile beside', 'refraction' ),
			'card' => esc_html__( 'Card, icon on top', 'refraction' ),
			'pill' => esc_html__( 'Pill', 'refraction' ),
			'tab' => esc_html__( 'Label in a colored tab', 'refraction' ),
			'bar' => esc_html__( 'Bar at the side', 'refraction' ),
			'frame' => esc_html__( 'Frame, label on its edge', 'refraction' ),
		], $look );
		$toned = [ 'condition' => [ 'look' => [ 'icon', 'card', 'pill', 'tab' ] ] ];
		$this->choose( 'tone', esc_html__( 'Color style', 'refraction' ), [
			'soft' => esc_html__( 'Tint', 'refraction' ),
			'solid' => esc_html__( 'Solid', 'refraction' ),
			'outline' => esc_html__( 'Outline', 'refraction' ),
			'none' => esc_html__( 'None', 'refraction' ),
		], 'soft', $toned + [ 'description' => esc_html__( 'Made from the Accent Color.', 'refraction' ) ] );
		$this->color( 'tone_ink', esc_html__( 'Color on the solid', 'refraction' ), [ self::ROOT => '--rf-uf-on: {{VALUE}};' ], [ 'condition' => $toned['condition'] + [ 'tone' => 'solid' ] ] );
		$as = [ '' => esc_html__( 'As the layout has it', 'refraction' ), 'yes' => esc_html__( 'Show', 'refraction' ), 'no' => esc_html__( 'Hide', 'refraction' ) ];
		$this->choose( 'show_label', esc_html__( 'Label', 'refraction' ), $as, '' );
		$this->choose( 'show_icon', esc_html__( 'Icon', 'refraction' ), $as, '' );
		$this->add_responsive_control( 'align', [
			'label' => esc_html__( 'Alignment', 'refraction' ),
			'type' => Controls_Manager::CHOOSE,
			'options' => [
				'start' => [ 'title' => esc_html__( 'Start', 'refraction' ), 'icon' => 'rficon-align-start-h' ],
				'center' => [ 'title' => esc_html__( 'Center', 'refraction' ), 'icon' => 'rficon-align-center-h' ],
				'end' => [ 'title' => esc_html__( 'End', 'refraction' ), 'icon' => 'rficon-align-end-h' ],
			],
			'selectors' => [ self::ROOT => '--rf-uf-align: {{VALUE}};' ],
		] );

		$this->group( 'sizes', esc_html__( 'Sizes', 'refraction' ) );
		$this->size( 'gap', esc_html__( 'Space beside the icon', 'refraction' ), '--rf-uf-gap', 0, 60 );
		$this->size( 'label_gap', esc_html__( 'Space beside the label', 'refraction' ), '--rf-uf-label-gap', 0, 60 );
		$this->size( 'label_width', esc_html__( 'Label Width', 'refraction' ), '--rf-uf-label-width', 40, 320, [ 'condition' => [ 'look' => 'line' ] ] );
		$this->size( 'icon_size', esc_html__( 'Icon Size', 'refraction' ), '--rf-uf-icon', 10, 80 );
		$this->size( 'tile_size', esc_html__( 'Tile Size', 'refraction' ), '--rf-uf-tile', 24, 140, [ 'condition' => [ 'look' => [ 'icon', 'card' ] ] ] );
		$this->size( 'tile_radius', esc_html__( 'Tile Corners', 'refraction' ), '--rf-uf-tile-radius', 0, 70, [ 'condition' => [ 'look' => [ 'icon', 'card' ] ] ] );
		$boxed = [ 'condition' => [ 'look' => [ 'card', 'pill', 'tab', 'bar', 'frame' ] ] ];
		$this->size( 'space', esc_html__( 'Inner Space', 'refraction' ), '--rf-uf-space', 0, 60, $boxed );
		$this->size( 'corners', esc_html__( 'Corners', 'refraction' ), '--rf-uf-radius', 0, 60, $boxed );
		$this->size( 'edge', esc_html__( 'Line Width', 'refraction' ), '--rf-uf-edge', 0, 12, [ 'condition' => [ 'look' => [ 'line', 'card', 'pill', 'tab', 'bar', 'frame' ] ] ] );

		$this->type_style( 'value', esc_html__( 'Answer', 'refraction' ), self::FACT . '__value' );
		$this->choose( 'tag', esc_html__( 'HTML Tag', 'refraction' ), array_combine( [ 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ], [ 'div', 'p', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6' ] ), 'div', [ 'description' => esc_html__( 'A heading takes the site\'s heading style.', 'refraction' ) ] );
		$this->type_style( 'label', esc_html__( 'Label', 'refraction' ), self::FACT . '__label' );
		$this->group( 'icon_color', esc_html__( 'Icon And Small Buttons', 'refraction' ) );
		$this->color( 'icon_ink', esc_html__( 'Icon Color', 'refraction' ), [ self::FACT . '__icon' => 'color: {{VALUE}};' ] );
		$this->color( 'tool_ink', esc_html__( 'Copy And Pencil Color', 'refraction' ), [ self::ROOT . ' .rf-uf__tool' => 'color: {{VALUE}};' ] );
		$this->end_section();
	}

	protected function body( \WP_User $user, array $settings, bool $editor ): string {
		$fields = $this->fields( $settings );
		$editing = $this->can_change() ? (string) $settings['editing'] : 'never';
		$known = Fields::known();
		// What only the team changes has nothing to open.
		$open_to = 'never' !== $editing ? array_filter( $fields, static fn( array $field ): bool => ! $field['staff'] && empty( $known[ $field['key'] ]['staff'] ) ) : [];
		$pencil = $open_to && in_array( $editing, [ 'pencil', 'both' ], true );
		$link = (string) $settings['link'];
		$config = $this->source( $settings );

		if ( ! $config || ( 'field' === $config['kind'] && empty( $config['field'] ) ) ) {
			return $editor ? '<p class="rf-pf-out">' . esc_html__( 'Choose a field, or give the new one a label.', 'refraction' ) . '</p>' : '';
		}

		$config += [
			'link' => 'to' === $link ? (string) ( $settings['link_to']['url'] ?? '' ) : $link,
			'none' => (string) ( $settings['empty_text'] ?? '' ),
		];
		$hides = 'hide' === ( $settings['empty'] ?? '' ) && ! $pencil;
		list( $html, $filled ) = Info::draw( $user, $config, $editor && 'yes' !== ( $settings['empty_preview'] ?? '' ) );

		if ( ! $filled && $hides && ! $open_to ) {
			return '';
		}

		$opened = $open_to && $editor && 'yes' === $settings['preview_form'];
		list( $json, $signature ) = Fields::sign( $config );
		$look = (string) $settings['look'];
		$label = trim( (string) $settings['label'] );
		$show = static fn( string $part, array $looks ): bool => 'yes' === $settings[ 'show_' . $part ] || ( '' === $settings[ 'show_' . $part ] && in_array( $look, $looks, true ) );
		$icon = $show( 'icon', [ 'icon', 'card', 'pill' ] ) && ! empty( $settings['icon']['value'] ) ? '<span class="rf-uf__icon" aria-hidden="true">' . Icons_Manager::try_get_icon_html( $settings['icon'], [ 'aria-hidden' => 'true' ] ) . '</span>' : '';
		$named = '' !== $label && $show( 'label', [ 'stack', 'under', 'line', 'icon', 'card', 'tab', 'bar', 'frame' ] ) ? '<div class="rf-uf__label">' . esc_html( $label ) . '</div>' : '';
		$tag = in_array( $settings['tag'], [ 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ], true ) ? $settings['tag'] : 'div';
		$more = static fn( string $text, string $space ): string => '' !== $text ? '<span class="rf-uf__more">' . ( 'after' === $space ? ' ' : '' ) . esc_html( $text ) . ( 'before' === $space ? ' ' : '' ) . '</span>' : '';
		$tool = static fn( string $attr, string $name, string $says ): string => '<button type="button" class="rf-uf__tool" ' . $attr . '>' . View::icon( $name ) . '<span class="rf-pf-sr">' . esc_html( $says ) . '</span></button>';
		$tools = ( 'yes' === $settings['copy'] ? $tool( 'data-rf-pf-copy', 'copy', /* translators: %s: a detail, for example Email. */ sprintf( __( 'Copy: %s', 'refraction' ), $label ) ) : '' )
			. ( $pencil ? $tool( 'data-rf-pf-edit aria-expanded="' . ( $opened ? 'true' : 'false' ) . '"', 'pencil', /* translators: %s: a detail, for example Email. */ sprintf( __( 'Change: %s', 'refraction' ), $label ) ) : '' );

		return '<div class="rf-uf is-' . esc_attr( $look ) . ' is-tone-' . esc_attr( $settings['tone'] ?? 'soft' ) . ( '' !== $named ? '' : ' is-bare' ) . ( $filled ? '' : ' is-empty' ) . ( $hides ? ' is-shy' : '' ) . '" data-rf-pf-view' . ( $opened ? ' hidden' : '' ) . '>' . $icon
			. '<div class="rf-uf__text">' . $named
			. '<' . $tag . ' class="rf-uf__value">' . $more( (string) $settings['before'], 'before' ) . '<span class="rf-uf__answer" data-config="' . esc_attr( $json ) . '" data-sig="' . esc_attr( $signature ) . '">' . $html . '</span>' . $more( (string) $settings['after'], 'after' ) . '</' . $tag . '></div>'
			. ( '' !== $tools ? '<div class="rf-uf__tools">' . $tools . '</div>' : '' ) . '</div>'
			. ( $open_to ? $this->form( $user, $open_to, $opened, 'pencil' !== $editing ) : '' ) . self::status();
	}

	private function form( \WP_User $user, array $fields, bool $opened, bool $together ): string {
		list( $config, $signature ) = Fields::sign( $fields );
		$html = '<form class="rf-pf-form rf-uf-form" novalidate data-config="' . esc_attr( $config ) . '" data-sig="' . esc_attr( $signature ) . '"' . ( $together ? ' data-together' : '' ) . ( $opened ? '' : ' hidden' ) . '><div class="rf-pf-fields is-form">';

		foreach ( $fields as $key => $field ) {
			$html .= View::field( $user, $field, 'rf-pf-' . $this->get_id() . '-' . $key );
		}

		return $html . '</div><div class="rf-uf-form__tools"><button type="submit" class="rf-uf__tool is-save">' . View::icon( 'check' ) . '<span class="rf-pf-sr">' . esc_html__( 'Save', 'refraction' ) . '</span></button>'
			. '<button type="button" class="rf-uf__tool" data-rf-pf-cancel>' . View::icon( 'close' ) . '<span class="rf-pf-sr">' . esc_html__( 'Cancel', 'refraction' ) . '</span></button></div></form>';
	}
}
