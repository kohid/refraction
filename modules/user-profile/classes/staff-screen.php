<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/** The fields the site's profile pages add, on each user's screen in WordPress, for the team: staff ones are set here. */
class Staff_Screen {

	const NAME = 'rf_profile';

	public static function register(): void {
		foreach ( [ 'show_user_profile', 'edit_user_profile' ] as $hook ) {
			add_action( $hook, [ __CLASS__, 'fields' ] );
		}

		foreach ( [ 'personal_options_update', 'edit_user_profile_update' ] as $hook ) {
			add_action( $hook, [ __CLASS__, 'save' ] );
		}
	}

	public static function fields( $user ): void {
		$known = Fields::known();

		if ( ! $known || ! current_user_can( 'edit_users' ) ) {
			return;
		}
		?>
		<h2 id="refraction-profile"><?php echo esc_html__( 'Profile page', 'refraction' ); ?></h2>
		<p><?php echo esc_html__( 'The fields your Profile Details widgets add. This person sees them on their profile.', 'refraction' ); ?></p>
		<table class="form-table" role="presentation">
			<?php foreach ( $known as $key => $field ) : ?>
				<tr>
					<th><label for="<?php echo esc_attr( self::NAME . '-' . $key ); ?>"><?php echo esc_html( $field['label'] ); ?></label></th>
					<td>
						<?php echo View::input( $field, Fields::value( $user, $field ), self::NAME . '-' . $key, self::NAME . '[' . $key . ']', 'regular-text' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in View. ?>
						<?php if ( $field['staff'] ) : ?>
							<p class="description"><?php echo esc_html__( 'Only your team can change this.', 'refraction' ); ?></p>
						<?php endif; ?>
					</td>
				</tr>
			<?php endforeach; ?>
		</table>
		<?php
	}

	public static function save( $user_id ): void {
		$user = get_userdata( (int) $user_id );

		if ( ! $user || ! current_user_can( 'edit_users' ) || ! current_user_can( 'edit_user', $user->ID ) || ! isset( $_POST[ self::NAME ] ) || ! is_array( $_POST[ self::NAME ] ) ) {
			return;
		}

		check_admin_referer( 'update-user_' . $user->ID );

		$posted = wp_unslash( $_POST[ self::NAME ] ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- each value in Fields::check().
		$known = Fields::known();
		$values = [];

		foreach ( $known as $key => $field ) {
			list( $value, $error ) = Fields::check( [ 'required' => false ] + $field, $posted[ $key ] ?? '' );

			// A wrong one stays as it was.
			if ( '' === $error ) {
				$values[ $key ] = $value;
			}
		}

		Fields::write( $user, $known, $values );
	}
}
