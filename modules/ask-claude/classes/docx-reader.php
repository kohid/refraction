<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Walks a Word document's body in order: paragraphs (headings, list items, bold runs, line breaks, pictures) and
 * tables. Content controls (w:sdt) are read through.
 */
class Docx_Reader {

	/** @var array[] The pictures put into the media library, in order. */
	public $pictures = [];

	private $dom;

	private $zip;

	private $rels;

	private $xpath;

	/** rId => the text marking that picture (each picture is imported once). */
	private $seen = [];

	public function __construct( \DOMDocument $dom, \ZipArchive $zip, array $rels ) {
		$this->dom = $dom;
		$this->zip = $zip;
		$this->rels = $rels;
		$this->xpath = new \DOMXPath( $dom );
		$this->xpath->registerNamespace( 'w', Document_Import::W );
		$this->xpath->registerNamespace( 'r', Document_Import::R );
		$this->xpath->registerNamespace( 'a', 'http://schemas.openxmlformats.org/drawingml/2006/main' );
		$this->xpath->registerNamespace( 'wp', 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing' );
		$this->xpath->registerNamespace( 'v', 'urn:schemas-microsoft-com:vml' );
	}

	public function text(): string {
		$body = $this->xpath->query( '/w:document/w:body' )->item( 0 );

		return $body ? implode( "\n\n", array_filter( $this->blocks( $body ), 'strlen' ) ) : '';
	}

	/** @return string[] */
	private function blocks( \DOMNode $parent ): array {
		$out = [];

		foreach ( $parent->childNodes as $node ) {
			if ( ! $node instanceof \DOMElement || Document_Import::W !== $node->namespaceURI ) {
				continue;
			}

			if ( 'p' === $node->localName ) {
				$out[] = $this->paragraph( $node );
			} elseif ( 'tbl' === $node->localName ) {
				$out[] = $this->table( $node );
			} elseif ( 'sdt' === $node->localName ) {
				foreach ( $this->xpath->query( 'w:sdtContent', $node ) as $content ) {
					$out = array_merge( $out, $this->blocks( $content ) );
				}
			}
		}

		return $out;
	}

	private function paragraph( \DOMElement $p ): string {
		$style = (string) $this->value( 'w:pPr/w:pStyle/@w:val', $p );
		$text = trim( $this->inline( $p ) );

		if ( '' === $text ) {
			return '';
		}

		$level = 0;

		if ( preg_match( '/^(?:heading|kop|titre|überschrift)\s*([1-6])$/i', $style, $m ) ) {
			$level = (int) $m[1];
		} elseif ( preg_match( '/^title$/i', $style ) ) {
			$level = 1;
		} elseif ( preg_match( '/^subtitle$/i', $style ) ) {
			$level = 2;
		} elseif ( '' !== (string) $this->value( 'w:pPr/w:outlineLvl/@w:val', $p ) ) {
			$level = min( 6, (int) $this->value( 'w:pPr/w:outlineLvl/@w:val', $p ) + 1 );
		}

		if ( $level ) {
			// A heading is plain text: its bold is the heading itself.
			return str_repeat( '#', $level ) . ' ' . trim( str_replace( '**', '', $text ) );
		}

		if ( $this->xpath->query( 'w:pPr/w:numPr', $p )->length ) {
			$depth = (int) $this->value( 'w:pPr/w:numPr/w:ilvl/@w:val', $p );

			return str_repeat( '  ', $depth ) . '- ' . $text;
		}

		return $text;
	}

	/** A paragraph's runs, in order: text, bold, tabs, breaks and pictures. */
	private function inline( \DOMElement $p ): string {
		$out = '';

		foreach ( $this->xpath->query( './/w:r', $p ) as $run ) {
			$piece = '';

			foreach ( $run->childNodes as $child ) {
				if ( ! $child instanceof \DOMElement ) {
					continue;
				}

				if ( 't' === $child->localName ) {
					$piece .= $child->textContent;
				} elseif ( 'tab' === $child->localName ) {
					$piece .= "\t";
				} elseif ( 'br' === $child->localName || 'cr' === $child->localName ) {
					$piece .= "\n";
				} elseif ( 'drawing' === $child->localName || 'pict' === $child->localName || 'object' === $child->localName ) {
					$out .= $this->picture( $child );
				}
			}

			$bold = $this->xpath->query( 'w:rPr/w:b[not(@w:val="0" or @w:val="false")]', $run )->length > 0;
			$out .= ( $bold && '' !== trim( $piece ) ) ? '**' . trim( $piece ) . '**' . ( preg_match( '/\s$/', $piece ) ? ' ' : '' ) : $piece;
		}

		// Bold runs side by side become one bold piece.
		return str_replace( '****', '', $out );
	}

	private function table( \DOMElement $table ): string {
		$rows = [];

		foreach ( $this->xpath->query( 'w:tr', $table ) as $tr ) {
			$cells = [];

			foreach ( $this->xpath->query( 'w:tc', $tr ) as $tc ) {
				$parts = [];

				foreach ( $this->xpath->query( './/w:p', $tc ) as $p ) {
					$parts[] = trim( $this->inline( $p ) );
				}

				$cells[] = str_replace( '|', '/', implode( ' ', array_filter( $parts, 'strlen' ) ) );
			}

			$rows[] = '| ' . implode( ' | ', $cells ) . ' |';
		}

		return implode( "\n", $rows );
	}

	/** A picture: imported into the media library once, and marked where it is. */
	private function picture( \DOMElement $node ): string {
		$id = (string) ( $this->value( './/a:blip/@r:embed', $node ) ?: $this->value( './/v:imagedata/@r:id', $node ) );
		$alt = trim( (string) ( $this->value( './/wp:docPr/@descr', $node ) ?: $this->value( './/wp:docPr/@title', $node ) ) );

		if ( '' === $id || empty( $this->rels[ $id ] ) ) {
			return '';
		}

		if ( isset( $this->seen[ $id ] ) ) {
			return $this->seen[ $id ];
		}

		$this->seen[ $id ] = '';
		$target = ltrim( str_replace( '\\', '/', $this->rels[ $id ] ), '/' );
		$path = 0 === strpos( $target, 'word/' ) ? $target : 'word/' . $target;
		$ext = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
		$stat = $this->zip->statName( $path );

		if ( count( $this->pictures ) >= Document_Import::MAX_PICTURES || ! in_array( $ext, Document_Import::PICTURE_TYPES, true ) || ! $stat || $stat['size'] > Document_Import::MAX_PICTURE || false !== strpos( $path, '..' ) ) {
			return '';
		}

		$picture = Document_Import::sideload( (string) $this->zip->getFromName( $path ), sanitize_file_name( basename( $path ) ), $alt );

		if ( ! $picture ) {
			return '';
		}

		$this->pictures[] = $picture;
		$this->seen[ $id ] = "\n[Picture: media id " . $picture['id'] . ( '' !== $alt ? ' - ' . $alt : '' ) . "]\n";

		return $this->seen[ $id ];
	}

	private function value( string $query, \DOMNode $context ) {
		$found = $this->xpath->query( $query, $context );

		return $found && $found->length ? $found->item( 0 )->nodeValue : null;
	}
}
