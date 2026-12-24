/**
 * Refraction > Settings > Images > Pictures already in the library: works through the library a few seconds at a time,
 * and says how far it is.
 */
import { __, _n, sprintf } from '@wordpress/i18n';

const box = document.querySelector( '#refraction-library-images' );

if ( box ) {
	const find = ( name ) => box.querySelector( `.rf-li-${ name }` );
	const status = find( 'status' );
	const bar = find( 'bar' );
	const make = find( 'make' );
	const back = find( 'back' );
	const canMake = ! make.disabled;
	let state = JSON.parse( box.dataset.state );

	const show = () => {
		const lines = [];

		if ( state.lighter ) {
			/* Translators: 1: number of pictures. 2: a size, such as "41 MB". */
			lines.push( sprintf( _n( '%1$d picture is lighter, %2$s less in all sizes together.', '%1$d pictures are lighter, %2$s less in all sizes together.', state.lighter, 'refraction' ), state.lighter, state.saved ) );
		}

		if ( state.waiting ) {
			/* Translators: %d: number of pictures. */
			lines.push( sprintf( _n( '%d JPG or PNG picture has not been looked at yet.', '%d JPG and PNG pictures have not been looked at yet.', state.waiting, 'refraction' ), state.waiting ) );
		} else if ( ! state.lighter ) {
			lines.push( __( 'There is nothing to make lighter.', 'refraction' ) );
		}

		status.textContent = lines.join( ' ' );
		make.hidden = ! state.waiting;
		back.hidden = ! state.lighter;
	};

	const run = async ( what ) => {
		const count = () => ( 'back' === what ? state.lighter : state.waiting );
		const total = Math.max( 1, count() );

		make.disabled = back.disabled = true;
		bar.hidden = false;
		bar.value = 0;
		status.textContent = 'back' === what ? __( 'Going back to the originals…', 'refraction' ) : __( 'Making pictures lighter… Keep this page open.', 'refraction' );

		try {
			let finished = false;

			while ( ! finished ) {
				const response = await fetch( box.dataset.url, {
					method: 'POST',
					credentials: 'same-origin',
					body: new URLSearchParams( { action: box.dataset.action, nonce: box.dataset.nonce, do: what } ),
				} );
				const answer = await response.json().catch( () => null );

				if ( ! answer?.success ) {
					throw new Error( answer?.data?.message || __( 'The server stopped on a picture. Press the button again: it goes on with the next one.', 'refraction' ) );
				}

				state = answer.data;
				finished = state.finished;
				bar.value = Math.round( 100 * ( total - count() ) / total );
			}

			show();
		} catch ( error ) {
			status.textContent = error.message;
		}

		bar.hidden = true;
		make.disabled = ! canMake;
		back.disabled = false;
	};

	make.addEventListener( 'click', () => run( 'make' ) );
	back.addEventListener( 'click', () => run( 'back' ) );
	show();
}
