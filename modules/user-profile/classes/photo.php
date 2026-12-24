<?php
namespace Refraction\Modules\UserProfile\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A person's own photo: a square made on this site from the picture they chose, shown wherever WordPress shows their
 * avatar. And their cover: a wide picture for the User Cover widget. The picture is written again by the image editor, so nothing hidden in the uploaded file is kept, and it
 * does not go in the Media Library.
 */
class Photo {

	/** Not under Fields::META: a field may be named "photo". */
	const META = [ 'photo' => '_rfpx_photo', 'cover' => '_rfpx_cover' ];
	const DIR = 'refraction-profile';
	const SIZE = 512;
	const COVER = [ 1600, 640 ];
	const MAX_BYTES = 8 * MB_IN_BYTES;
	const MAX_SIDE = 8000;
	const TYPES = [ 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp' ];

	public static function register(): void {
		add_filter( 'pre_get_avatar_data', [ __CLASS__, 'avatar_data' ], 10, 2 );
		add_action( 'delete_user', static function ( $user_id ) {
			self::remove( (int) $user_id );
			self::remove( (int) $user_id, 'cover' );
		} );
	}

	private static function file( int $user_id, string $kind ): string {
		$file = (string) get_user_meta( $user_id, self::META[ $kind ], true );

		return basename( $file ) === $file ? $file : '';
	}

	public static function has( int $user_id, string $kind = 'photo' ): bool {
		return '' !== self::file( $user_id, $kind );
	}

	public static function path( int $user_id, string $kind = 'photo' ): string {
		$file = self::file( $user_id, $kind );

		return '' !== $file ? wp_upload_dir( null, false )['basedir'] . '/' . self::DIR . '/' . $file : '';
	}

	public static function url( int $user_id, string $kind = 'photo' ): string {
		$file = self::file( $user_id, $kind );

		return '' !== $file ? set_url_scheme( wp_upload_dir( null, false )['baseurl'] . '/' . self::DIR . '/' . $file ) : '';
	}

	/** @return string What is wrong ('' saved). */
	public static function save( int $user_id, array $upload, string $kind = 'photo' ): string {
		$tmp = (string) ( $upload['tmp_name'] ?? '' );

		if ( in_array( (int) ( $upload['error'] ?? UPLOAD_ERR_NO_FILE ), [ UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE ], true ) || (int) ( $upload['size'] ?? 0 ) > self::MAX_BYTES ) {
			return __( 'This picture is too large. Choose one under 8 MB.', 'refraction' );
		}

		if ( UPLOAD_ERR_OK !== (int) ( $upload['error'] ?? UPLOAD_ERR_NO_FILE ) || ! is_uploaded_file( $tmp ) ) {
			return __( 'The picture did not arrive. Try again.', 'refraction' );
		}

		$info = @getimagesize( $tmp ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- a file that is no picture.
		$type = $info ? $info['mime'] : '';

		if ( ! isset( self::TYPES[ $type ] ) ) {
			return __( 'Choose a JPG, PNG or WebP picture.', 'refraction' );
		}

		// Opening a huge picture takes more memory than a site has.
		if ( max( $info[0], $info[1] ) > self::MAX_SIDE || min( $info[0], $info[1] ) < 40 ) {
			return __( 'Choose a picture between 40 and 8000 pixels wide.', 'refraction' );
		}

		$editor = wp_get_image_editor( $tmp );

		if ( is_wp_error( $editor ) ) {
			return __( 'This site could not open the picture. Try a JPG.', 'refraction' );
		}

		$editor->maybe_exif_rotate();
		$size = $editor->get_size();
		list( $wide, $high ) = 'cover' === $kind ? self::COVER : [ self::SIZE, self::SIZE ];
		$scale = min( $size['width'] / $wide, $size['height'] / $high );
		$width = (int) round( $wide * $scale );
		$height = (int) round( $high * $scale );
		$to = min( 1, $scale );
		// A person's face is above the middle of a tall picture.
		$cropped = $editor->crop( (int) ( ( $size['width'] - $width ) / 2 ), (int) ( ( $size['height'] - $height ) / 3 ), $width, $height, max( 1, (int) round( $wide * $to ) ), max( 1, (int) round( $high * $to ) ) );
		$dir = wp_upload_dir( null, false )['basedir'] . '/' . self::DIR;
		$name = strtolower( wp_generate_password( 24, false ) ) . '.' . self::TYPES[ $type ];

		if ( is_wp_error( $cropped ) || ! wp_mkdir_p( $dir ) || is_wp_error( $editor->save( $dir . '/' . $name, $type ) ) ) {
			return __( 'The picture could not be saved. Try again later.', 'refraction' );
		}

		self::remove( $user_id, $kind );
		update_user_meta( $user_id, self::META[ $kind ], $name );

		return '';
	}

	public static function remove( int $user_id, string $kind = 'photo' ): void {
		$path = self::path( $user_id, $kind );

		if ( '' !== $path ) {
			wp_delete_file( $path );
			delete_user_meta( $user_id, self::META[ $kind ] );
		}
	}

	public static function avatar_data( $args, $who ) {
		if ( ! empty( $args['force_default'] ) || ! empty( $args['url'] ) ) {
			return $args;
		}

		$user_id = 0;

		if ( is_numeric( $who ) ) {
			$user_id = (int) $who;
		} elseif ( $who instanceof \WP_User ) {
			$user_id = (int) $who->ID;
		} elseif ( $who instanceof \WP_Post ) {
			$user_id = (int) $who->post_author;
		} elseif ( $who instanceof \WP_Comment ) {
			$user_id = (int) $who->user_id;
		}

		$url = $user_id ? self::url( $user_id ) : '';

		if ( '' !== $url ) {
			$args['url'] = $url;
			$args['found_avatar'] = true;
		}

		return $args;
	}
}
