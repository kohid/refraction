#!/usr/bin/env node
/**
 * A minimal MCP client for Refraction's MCP server (refraction/v1/mcp), for sessions that can not add the server
 * as an MCP connection, and for tests. Same environment as ask-claude-queue.mjs: REFRACTION_REST_URL, and
 * REFRACTION_REST_USER + REFRACTION_REST_PASSWORD (an Application Password). No dependencies (Node 18+).
 *
 *   node scripts/claude/refraction-mcp.mjs tools                    list the tools
 *   node scripts/claude/refraction-mcp.mjs call <tool> ['{"a":1}']   call one; arguments as JSON, or @file.json
 *
 * Prints the tool's text result; exit code 1 when the tool reports an error.
 */
import { readFileSync } from 'node:fs';

const [ command, tool, raw ] = process.argv.slice( 2 );
const base = ( process.env.REFRACTION_REST_URL || '' ).replace( /\/+$/, '' );
const fail = ( message ) => {
	console.error( `refraction-mcp: ${ message }` );
	process.exit( 1 );
};

if ( ! /^https:\/\//.test( base ) && ! /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test( base ) ) {
	fail( 'set REFRACTION_REST_URL to the site address (https://...)' );
}

const VERSION = '2026-07-28';
const META = { 'io.modelcontextprotocol/protocolVersion': VERSION, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': { name: 'refraction-mcp-cli', version: '2' } };
let next = 1;
// Set once a site older than 0.216.0 answers: it knows only the handshake versions.
let older = false;

async function rpc( method, params ) {
	const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...( older ? { 'MCP-Protocol-Version': '2025-06-18' } : { 'MCP-Protocol-Version': VERSION, 'Mcp-Method': method, ...( params.name ? { 'Mcp-Name': params.name } : {} ) } ) };

	if ( process.env.REFRACTION_REST_USER && process.env.REFRACTION_REST_PASSWORD ) {
		headers.Authorization = 'Basic ' + Buffer.from( `${ process.env.REFRACTION_REST_USER }:${ process.env.REFRACTION_REST_PASSWORD }` ).toString( 'base64' );
	}

	const response = await fetch( `${ base }/?rest_route=/refraction/v1/mcp`, { method: 'POST', headers, body: JSON.stringify( { jsonrpc: '2.0', id: next++, method, params: older ? params : { ...params, _meta: META } } ) } );
	const text = await response.text();

	if ( ! older && 'server/discover' === method && /"code":\s*-32601/.test( text ) ) {
		older = true;
		return rpc( 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: META[ 'io.modelcontextprotocol/clientInfo' ] } );
	}

	if ( ! response.ok ) {
		fail( `${ response.status } ${ text.slice( 0, 300 ) }` );
	}

	const data = JSON.parse( text );

	if ( data.error ) {
		fail( `${ data.error.code } ${ data.error.message }` );
	}

	return data.result;
}

await rpc( 'server/discover', {} );

if ( 'tools' === command ) {
	const { tools } = await rpc( 'tools/list', {} );
	console.log( tools.map( ( t ) => `${ t.name }(${ Object.keys( t.inputSchema.properties || {} ).join( ', ' ) }): ${ t.description }` ).join( '\n' ) );
} else if ( 'call' === command && tool ) {
	let args = {};

	if ( raw ) {
		args = JSON.parse( raw.startsWith( '@' ) ? readFileSync( raw.slice( 1 ), 'utf8' ) : raw );
	}

	const result = await rpc( 'tools/call', { name: tool, arguments: args } );
	console.log( result.content.map( ( c ) => c.text ).join( '\n' ) );
	process.exit( result.isError ? 1 : 0 );
} else {
	fail( 'usage: tools | call <tool> [json|@file]' );
}
