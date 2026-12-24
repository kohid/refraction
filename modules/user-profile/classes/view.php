<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** Markup the widgets, the answers to their script and the team's screen share. */
class View {

	/** Line drawings, 24 x 24. */
	const ICONS = [
		'camera' => '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
		'chevron' => '<path d="m6 9 6 6 6-6"/>',
		'check' => '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
		'form' => '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>',
		'event' => '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>',
		'order' => '<path d="M5 8h14l1 13H4zM8.5 10V7a3.5 3.5 0 0 1 7 0v3"/>',
		'message' => '<path d="M3 6h18v13H3zM3 7l9 7 9-7"/>',
		'pencil' => '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
		'close' => '<path d="m6 6 12 12M18 6 6 18"/>',
		'copy' => '<path d="M9 9h11v11H9zM15 9V4H4v11h5"/>',
		'comment' => '<path d="M4 4h16v12h-8l-5 4v-4H4z"/>',
	];

	public static function icon( string $name ): string {
		return '<svg class="rf-pf-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . self::ICONS[ $name ] . '</svg>';
	}

	/** A value as the visitor reads it: links that open, or a quiet line. `$value`: what to show instead of the saved one. */
	public static function value( \WP_User $user, array $field, $value = null ): string {
		$value = $value ?? Fields::value( $user, $field );

		if ( 'toggle' !== $field['type'] && in_array( $value, [ '', [] ], true ) ) {
			return '<span class="rf-pf-none">' . esc_html__( 'Not added yet', 'refraction' ) . '</span>';
		}

		$text = Fields::text( $field, $value );

		switch ( $field['type'] ) {
			case 'choices':
				return '<span class="rf-pf-tags">' . implode( '', array_map( static fn( string $one ): string => '<span>' . esc_html( $one ) . '</span>', $value ) ) . '</span>';
			case 'url':
				return '<a href="' . esc_url( $value ) . '" rel="nofollow noopener" target="_blank">' . esc_html( preg_replace( '#^https?://(www\.)?|/$#', '', $text ) ) . '</a>';
			case 'textarea':
				return nl2br( esc_html( $text ) );
			case 'email':
				$pending = 'email' === $field['key'] && ! empty( $field['own'] ) ? Email_Change::pending( $user->ID ) : '';

				/* translators: %s: email address. */
				return esc_html( $text ) . ( '' !== $pending ? ' <span class="rf-pf-wait">' . esc_html( sprintf( __( 'Waiting for you to confirm %s', 'refraction' ), $pending ) ) . '</span>' : '' );
		}

		return esc_html( $text );
	}

	/** The box, list or switch a field is changed with. */
	public static function input( array $field, $value, string $id, string $name, string $class = 'rf-pf-input', string $more = '' ): string {
		$attrs = ' id="' . esc_attr( $id ) . '"' . $more;
		$named = ' name="' . esc_attr( $name ) . '"';
		$class = ' class="' . esc_attr( $class ) . '"';

		switch ( $field['type'] ) {
			case 'textarea':
				return '<textarea rows="4"' . $attrs . $named . $class . '>' . esc_textarea( $value ) . '</textarea>';
			case 'select':
				$html = '<option value="">' . esc_html__( 'Choose', 'refraction' ) . '</option>';

				// An answer the list no longer has stays, until another is chosen.
				foreach ( array_unique( array_merge( $field['options'], array_filter( [ $value ] ) ) ) as $option ) {
					$html .= '<option' . selected( $option, $value, false ) . '>' . esc_html( $option ) . '</option>';
				}

				return '<select' . $attrs . $named . $class . '>' . $html . '</select>';
			case 'choices':
				$html = '';

				foreach ( $field['options'] as $option ) {
					$html .= '<label class="rf-pf-choice"><input type="checkbox" name="' . esc_attr( $name ) . '[]" value="' . esc_attr( $option ) . '"' . checked( in_array( $option, (array) $value, true ), true, false ) . '> <span>' . esc_html( $option ) . '</span></label> ';
				}

				return '<span class="rf-pf-choices" role="group" aria-labelledby="' . esc_attr( $id ) . '-label"' . $attrs . '>' . $html . '</span>';
			case 'toggle':
				// The empty one is what is sent when the switch is off.
				return '<input type="hidden"' . $named . ' value=""><input type="checkbox" role="switch" class="rf-pf-switch"' . $attrs . $named . ' value="1"' . checked( $value, '1', false ) . '>';
		}

		$types = [ 'email' => 'email', 'phone' => 'tel', 'url' => 'text', 'number' => 'number', 'date' => 'date' ];
		$own = ( ! empty( $field['own'] ) ? Fields::own() : Fields::ready() )[ $field['key'] ][2] ?? 'off';

		return '<input type="' . ( $types[ $field['type'] ] ?? 'text' ) . '"' . $attrs . $named . $class . ' value="' . esc_attr( $value ) . '" autocomplete="' . esc_attr( $own ) . '"' . ( 'number' === $field['type'] ? ' step="any"' : '' ) . ( 'url' === $field['type'] ? ' inputmode="url"' : '' ) . '>';
	}

	/** The photo, or the initials. `$fallback`: avatar shows WordPress's own avatar instead of the initials. */
	public static function photo( \WP_User $user, string $fallback = 'initials' ): string {
		$url = Photo::url( $user->ID );
		$url = '' === $url && 'avatar' === $fallback ? (string) get_avatar_url( $user->ID, [ 'size' => 256 ] ) : $url;

		return '<span class="rf-pf-photo" aria-hidden="true"><span class="rf-pf-photo__initials">' . esc_html( Fields::initials( $user ) ) . '</span><img alt=""' . ( '' !== $url ? ' src="' . esc_url( $url ) . '"' : ' hidden' ) . '></span>';
	}

	/** A box, list or switch with its label, help and the place for what is wrong. A staff field is only read. */
	public static function field( \WP_User $user, array $field, string $id ): string {
		$key = $field['key'];
		$staff = $field['staff'] || ! empty( Fields::known()[ $key ]['staff'] );
		$help = $staff ? __( 'Set by our team.', 'refraction' ) : ( '' === $field['help'] && 'email' === $key && $field['own'] ? __( 'We send a link to a new address to confirm it.', 'refraction' ) : $field['help'] );
		$label = esc_html( $field['label'] ) . ( $field['required'] && ! $staff ? ' <span class="rf-pf-required">' . esc_html__( '(required)', 'refraction' ) . '</span>' : '' );
		$more = ( '' !== $help ? ' aria-describedby="' . esc_attr( $id ) . '-help"' : '' ) . ( $field['required'] ? ( 'choices' === $field['type'] ? '' : ' aria-required="true"' ) : '' );

		return '<div class="rf-pf-field is-' . esc_attr( $field['type'] ) . ( $field['wide'] ? ' is-wide' : '' ) . '" data-key="' . esc_attr( $key ) . '">'
			// Several boxes, and an answer that is only read, have no one box to be the label of.
			. ( $staff || 'choices' === $field['type'] ? '<span class="rf-pf-label" id="' . esc_attr( $id ) . '-label">' . $label . '</span>' : '<label class="rf-pf-label" for="' . esc_attr( $id ) . '">' . $label . '</label>' )
			. ( $staff ? '<span class="rf-pf-value">' . self::value( $user, $field ) . '</span>' : self::input( $field, Fields::value( $user, $field ), $id, 'values[' . $key . ']', 'rf-pf-input', $more ) )
			. ( '' !== $help ? '<span class="rf-pf-help" id="' . esc_attr( $id ) . '-help">' . esc_html( $help ) . '</span>' : '' ) . '<span class="rf-pf-error" hidden></span></div>';
	}

	/** Fills in {first_name} and the rest in escaped markup, each in a span the script can write again. */
	public static function fill( string $html, array $tokens ): string {
		return (string) preg_replace_callback( '/\{(\w+)\}/', static function ( $m ) use ( $tokens ) {
			return isset( $tokens[ $m[1] ] ) ? '<span data-rf-pf-token="' . esc_attr( $m[1] ) . '">' . esc_html( $tokens[ $m[1] ] ) . '</span>' : $m[0];
		}, $html );
	}
}
