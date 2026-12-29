<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The rules of the Model Context Protocol versions this server speaks (0.216.0). Older clients start with an
 * `initialize` handshake (up to 2025-11-25); since 2026-07-28 there is none: every request names its version and the
 * client's capabilities in `_meta`, repeats the version, method and tool name in HTTP headers, and `server/discover`
 * tells what the server is. Both work on the same address.
 * https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
 *
 * Pure: tested without WordPress in scripts/test-ask-claude.php.
 */
class Mcp_Protocol {

	const MODERN = [ '2026-07-28' ];

	const LEGACY = [ '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05' ];

	const META = 'io.modelcontextprotocol/';

	/** How long a client may keep the list of tools: an hour (it changes with a plugin update). */
	const TTL_MS = 3600000;

	/** Whether a message is a request of the versions without a handshake. */
	public static function is_modern( array $message, string $version_header ): bool {
		return 'server/discover' === ( $message['method'] ?? '' ) || in_array( $version_header, self::MODERN, true ) || null !== self::meta( $message, 'protocolVersion' );
	}

	/** The version for an older client's handshake: the one it asks for, else the newest with a handshake. */
	public static function negotiate( string $asked ): string {
		return in_array( $asked, self::LEGACY, true ) ? $asked : self::LEGACY[0];
	}

	/** @return mixed|null */
	private static function meta( array $message, string $key ) {
		$meta = is_array( $message['params'] ?? null ) && is_array( $message['params']['_meta'] ?? null ) ? $message['params']['_meta'] : [];

		return $meta[ self::META . $key ] ?? null;
	}

	/**
	 * Why a request without a handshake is refused, or null when it is well formed.
	 *
	 * @param array $message The JSON-RPC request.
	 * @param array $headers version, method and name: the MCP-Protocol-Version, Mcp-Method and Mcp-Name headers.
	 * @return array|null [ status, error ]
	 */
	public static function refuse( array $message, array $headers ): ?array {
		$version = self::meta( $message, 'protocolVersion' );

		if ( ! is_string( $version ) || ! is_array( self::meta( $message, 'clientCapabilities' ) ) ) {
			return self::error( -32602, 'Invalid params: _meta needs ' . self::META . 'protocolVersion and ' . self::META . 'clientCapabilities' );
		}

		$body = [ 'version' => $version, 'method' => (string) ( $message['method'] ?? '' ) ];

		if ( 'tools/call' === $body['method'] ) {
			$body['name'] = (string) ( $message['params']['name'] ?? '' );
		}

		$names = [ 'version' => 'MCP-Protocol-Version', 'method' => 'Mcp-Method', 'name' => 'Mcp-Name' ];

		foreach ( $body as $key => $value ) {
			if ( self::plain( (string) ( $headers[ $key ] ?? '' ) ) !== $value ) {
				return self::error( -32020, 'Header mismatch: ' . $names[ $key ] . ' does not match the request body' );
			}
		}

		if ( ! in_array( $version, array_merge( self::MODERN, self::LEGACY ), true ) ) {
			return self::error( -32022, 'Unsupported protocol version', [ 'supported' => array_merge( self::MODERN, self::LEGACY ), 'requested' => $version ] );
		}

		return null;
	}

	/** A header value, also when it was sent as =?base64?...?= */
	private static function plain( string $header ): string {
		if ( 1 === preg_match( '/^=\?base64\?([A-Za-z0-9+\/=]*)\?=$/', $header, $m ) ) {
			return (string) base64_decode( $m[1], true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- The protocol's encoding of header values.
		}

		return $header;
	}

	private static function error( int $code, string $message, array $data = [] ): array {
		return [ 'status' => 400, 'error' => [ 'code' => $code, 'message' => $message ] + ( $data ? [ 'data' => $data ] : [] ) ];
	}

	/** A result with what these versions ask of every result, and how long a list may be kept. */
	public static function complete( array $result, string $method, array $server ): array {
		$out = [ 'resultType' => 'complete' ] + $result + [ '_meta' => [ self::META . 'serverInfo' => $server ] ];

		return in_array( $method, [ 'server/discover', 'tools/list' ], true ) ? $out + [ 'ttlMs' => self::TTL_MS, 'cacheScope' => 'private' ] : $out;
	}
}
