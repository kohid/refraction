<?php
namespace Refraction\Modules\AskClaude\Classes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Refraction as an MCP server (Model Context Protocol, Streamable HTTP transport, stateless JSON responses) at
 * /wp-json/refraction/v1/mcp. Claude Code (on the person's own Claude plan) connects with an Application Password,
 * reads the widgets, pages and media, and builds drafts it can preview and compare in a browser (Mcp_Tools).
 * JSON-RPC 2.0: server/discover, tools/list and tools/call for clients of the current protocol; initialize, ping,
 * tools/list and tools/call for older ones (Mcp_Protocol tells them apart). Notifications get 202. The site makes no
 * outbound call.
 */
class Mcp_Server {

	const INSTRUCTIONS = 'Build pages and templates for this WordPress site with Refraction\'s own widgets. Start with get_format, get_site and list_widgets; look up settings with get_widget_controls; use library files from list_media (upload_media adds files). Nothing here publishes or changes a live page: save_draft makes a new draft page or template (header, footer, single, archive, popup, loop item...), copy_page makes a draft copy of an existing one, and edit_draft changes parts of a draft without sending the rest again (get_page with view "outline" gives the element ids). Open the preview link in a browser at desktop and phone widths, compare with the reference and correct it until it matches; then propose_to_page offers the draft to the existing page. The owner publishes templates. Ask Claude requests from the editor: list_requests, get_request, answer_request.';

	public function register(): void {
		register_rest_route( Queue_Rest::NS, '/mcp', [
			[
				'methods' => 'POST',
				'callback' => [ $this, 'handle' ],
				'permission_callback' => [ self::class, 'allowed' ],
			],
			[
				// Server-sent events are not offered; clients then use plain POST responses.
				'methods' => 'GET',
				'callback' => static function () {
					return new \WP_REST_Response( null, 405 );
				},
				'permission_callback' => '__return_true',
			],
		] );
	}

	public static function allowed(): bool {
		return is_user_logged_in() && ( Job_Queue::can_build() || current_user_can( 'edit_pages' ) );
	}

	private static function server(): array {
		return [ 'name' => 'refraction', 'title' => 'Refraction page builder', 'version' => REFRACTION_VERSION ];
	}

	/** @param array|object $result */
	private static function reply( $id, $result ): array {
		return [ 'jsonrpc' => '2.0', 'id' => $id, 'result' => $result ];
	}

	private static function fail( $id, int $code, string $message ): array {
		return [ 'jsonrpc' => '2.0', 'id' => $id, 'error' => [ 'code' => $code, 'message' => $message ] ];
	}

	public function handle( \WP_REST_Request $request ) {
		// A page of another website must not reach the server through a visitor's browser.
		$origin = (string) $request->get_header( 'origin' );

		if ( '' !== $origin && ! is_allowed_http_origin( $origin ) ) {
			return new \WP_REST_Response( self::fail( null, -32600, 'Origin not allowed' ), 403 );
		}

		$message = json_decode( (string) $request->get_body(), true );

		if ( ! is_array( $message ) ) {
			return new \WP_REST_Response( self::fail( null, -32700, 'Parse error' ), 200 );
		}

		// A batch (older protocol versions): answer each request in it.
		if ( array_values( $message ) === $message ) {
			$out = array_values( array_filter( array_map( [ $this, 'one' ], $message ) ) );

			return $out ? new \WP_REST_Response( $out, 200 ) : new \WP_REST_Response( null, 202 );
		}

		$version = (string) $request->get_header( 'mcp_protocol_version' );

		if ( isset( $message['id'] ) && is_string( $message['method'] ?? null ) && 'initialize' !== $message['method'] && Mcp_Protocol::is_modern( $message, $version ) ) {
			return $this->modern( $message, [
				'version' => $version,
				'method' => (string) $request->get_header( 'mcp_method' ),
				'name' => (string) $request->get_header( 'mcp_name' ),
			] );
		}

		$out = $this->one( $message );

		return null === $out ? new \WP_REST_Response( null, 202 ) : new \WP_REST_Response( $out, 200 );
	}

	/** A request of the protocol versions without a handshake. */
	private function modern( array $message, array $headers ): \WP_REST_Response {
		$id = $message['id'];
		$refused = Mcp_Protocol::refuse( $message, $headers );

		if ( $refused ) {
			return new \WP_REST_Response( [ 'jsonrpc' => '2.0', 'id' => $id, 'error' => $refused['error'] ], $refused['status'] );
		}

		switch ( $message['method'] ) {
			case 'server/discover':
				$result = [
					'supportedVersions' => array_merge( Mcp_Protocol::MODERN, Mcp_Protocol::LEGACY ),
					'capabilities' => [ 'tools' => (object) [] ],
					'instructions' => self::INSTRUCTIONS,
				];
				break;
			case 'tools/list':
				$result = [ 'tools' => Mcp_Tools::definitions() ];
				break;
			case 'tools/call':
				$result = self::run( $message['params'] );
				break;
			default:
				return new \WP_REST_Response( self::fail( $id, -32601, 'Method not found: ' . $message['method'] ), 404 );
		}

		return new \WP_REST_Response( self::reply( $id, Mcp_Protocol::complete( $result, $message['method'], self::server() ) ), 200 );
	}

	/** Runs a tool. */
	private static function run( array $params ): array {
		[ $data, $is_error ] = Mcp_Tools::call( (string) ( $params['name'] ?? '' ), is_array( $params['arguments'] ?? null ) ? $params['arguments'] : [] );

		return [
			'content' => [ [ 'type' => 'text', 'text' => is_string( $data ) ? $data : (string) wp_json_encode( $data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) ] ],
			'isError' => $is_error,
		];
	}

	/** @return array|null The response to a client with a handshake, or null for a notification. */
	public function one( $message ): ?array {
		if ( ! is_array( $message ) || '2.0' !== ( $message['jsonrpc'] ?? '' ) || ! is_string( $message['method'] ?? null ) ) {
			return self::fail( is_array( $message ) ? $message['id'] ?? null : null, -32600, 'Invalid request' );
		}

		if ( ! array_key_exists( 'id', $message ) ) {
			return null;
		}

		$id = $message['id'];
		$params = is_array( $message['params'] ?? null ) ? $message['params'] : [];

		switch ( $message['method'] ) {
			case 'initialize':
				return self::reply( $id, [
					'protocolVersion' => Mcp_Protocol::negotiate( (string) ( $params['protocolVersion'] ?? '' ) ),
					'capabilities' => [ 'tools' => [ 'listChanged' => false ] ],
					'serverInfo' => self::server(),
					'instructions' => self::INSTRUCTIONS,
				] );
			case 'ping':
				return self::reply( $id, (object) [] );
			case 'tools/list':
				return self::reply( $id, [ 'tools' => Mcp_Tools::definitions() ] );
			case 'tools/call':
				return self::reply( $id, self::run( $params ) );
			default:
				return self::fail( $id, -32601, 'Method not found: ' . $message['method'] );
		}
	}
}
