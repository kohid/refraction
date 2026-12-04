<?php
namespace Refraction\Modules\AskClaude\Classes;

use Refraction\Modules\AskClaude\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A document for Ask Claude to build from (0.152.6): POST ask-claude/document with a Word file (.docx), Markdown (.md)
 * or text (.txt). It becomes text Claude can read: headings as #, lists as -, bold as **, tables as | rows |; the
 * pictures in a Word file go into the media library (where Claude may use them) and are marked where they were:
 * [Picture: media id 123 - its description]. The panel sends that text with the request, so Claude builds the page
 * from the person's own copy and pictures, in their order.
 */
class Document_Import {

	const NS = 'refraction/v1';

	const MAX_FILE = 20 * MB_IN_BYTES;

	const MAX_XML = 15 * MB_IN_BYTES;

	const MAX_TEXT = 200000;

	const MAX_PICTURES = 20;

	const MAX_PICTURE = 10 * MB_IN_BYTES;

	const PICTURE_TYPES = [ 'png', 'jpg', 'jpeg', 'gif', 'webp' ];

	const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

	const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

	private static function error( string $message, int $status = 400 ): \WP_Error {
		return new \WP_Error( 'refraction_ask_claude_document', $message, [ 'status' => $status ] );
	}

	public function register(): void {
		register_rest_route( self::NS, '/ask-claude/document', [
			'methods' => 'POST',
			'callback' => [ $this, 'import' ],
			'permission_callback' => static function () {
				return Module::can_use() && current_user_can( 'upload_files' );
			},
		] );
	}

	public function import( \WP_REST_Request $request ) {
		$file = $request->get_file_params()['file'] ?? null;

		if ( ! is_array( $file ) || ! empty( $file['error'] ) || empty( $file['tmp_name'] ) || ! is_uploaded_file( $file['tmp_name'] ) ) {
			return self::error( __( 'The document did not arrive. Try again.', 'refraction' ) );
		}

		if ( (int) $file['size'] > self::MAX_FILE ) {
			return self::error( __( 'The document is larger than 20 MB.', 'refraction' ) );
		}

		$name = sanitize_file_name( (string) $file['name'] );
		$ext = strtolower( pathinfo( $name, PATHINFO_EXTENSION ) );

		if ( in_array( $ext, [ 'md', 'markdown', 'txt' ], true ) ) {
			$text = (string) file_get_contents( $file['tmp_name'] ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			$text = wp_check_invalid_utf8( $text, true );
			$pictures = [];
		} elseif ( 'docx' === $ext ) {
			$read = self::docx( $file['tmp_name'] );

			if ( is_wp_error( $read ) ) {
				return $read;
			}

			[ $text, $pictures ] = $read;
		} else {
			return self::error( __( 'Use a Word document (.docx), Markdown (.md) or text (.txt). From Google Docs: File > Download > Microsoft Word.', 'refraction' ) );
		}

		$text = trim( preg_replace( "/\n{3,}/", "\n\n", str_replace( "\r", '', $text ) ) );

		if ( '' === $text ) {
			return self::error( __( 'No text was found in that document.', 'refraction' ) );
		}

		if ( mb_strlen( $text ) > self::MAX_TEXT ) {
			$text = mb_substr( $text, 0, self::MAX_TEXT );
		}

		return [ 'name' => $name, 'text' => $text, 'chars' => mb_strlen( $text ), 'pictures' => $pictures ];
	}

	/**
	 * A Word document's text and pictures.
	 *
	 * @param string $path The uploaded file.
	 * @return array|\WP_Error [ text, pictures ]
	 */
	private static function docx( string $path ) {
		if ( ! class_exists( '\ZipArchive' ) || ! class_exists( '\DOMDocument' ) ) {
			return self::error( __( 'This server cannot read Word documents (PHP zip and xml are missing). Save it as text and try again.', 'refraction' ) );
		}

		$zip = new \ZipArchive();

		if ( true !== $zip->open( $path ) ) {
			return self::error( __( 'That file is not a Word document this site can read.', 'refraction' ) );
		}

		$stat = $zip->statName( 'word/document.xml' );

		if ( ! $stat || $stat['size'] > self::MAX_XML ) {
			$zip->close();

			return self::error( __( 'That file is not a Word document this site can read.', 'refraction' ) );
		}

		$dom = new \DOMDocument();
		$ok = $dom->loadXML( (string) $zip->getFromName( 'word/document.xml' ), LIBXML_NONET | LIBXML_COMPACT );

		if ( ! $ok ) {
			$zip->close();

			return self::error( __( 'That Word document could not be read.', 'refraction' ) );
		}

		$reader = new Docx_Reader( $dom, $zip, self::relationships( $zip ) );
		$text = $reader->text();
		$zip->close();

		return [ $text, $reader->pictures ];
	}

	/** rId => target, from word/_rels/document.xml.rels. */
	private static function relationships( \ZipArchive $zip ): array {
		$xml = (string) $zip->getFromName( 'word/_rels/document.xml.rels' );
		$out = [];

		if ( '' === $xml ) {
			return $out;
		}

		$dom = new \DOMDocument();

		if ( ! $dom->loadXML( $xml, LIBXML_NONET ) ) {
			return $out;
		}

		foreach ( $dom->getElementsByTagName( 'Relationship' ) as $rel ) {
			$out[ $rel->getAttribute( 'Id' ) ] = $rel->getAttribute( 'Target' );
		}

		return $out;
	}

	/**
	 * Puts one of the document's pictures into the media library.
	 *
	 * @param string $bytes The picture.
	 * @param string $name  Its file name.
	 * @param string $alt   Its description in the document.
	 * @return array|null [ id, url, title ]
	 */
	public static function sideload( string $bytes, string $name, string $alt ): ?array {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';

		$tmp = wp_tempnam( $name );

		if ( ! $tmp || false === file_put_contents( $tmp, $bytes ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
			return null;
		}

		$title = '' !== $alt ? $alt : pathinfo( $name, PATHINFO_FILENAME );
		$id = media_handle_sideload( [ 'name' => $name, 'tmp_name' => $tmp ], 0, $title );

		if ( is_wp_error( $id ) ) {
			wp_delete_file( $tmp );

			return null;
		}

		if ( '' !== $alt ) {
			update_post_meta( $id, '_wp_attachment_image_alt', $alt );
		}

		return [ 'id' => (int) $id, 'url' => (string) wp_get_attachment_image_url( $id, 'thumbnail' ), 'title' => $title ];
	}
}
