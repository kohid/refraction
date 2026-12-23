import LocalStorage from './local-storage';

// What the editor starts over each time it opens. In the browser's shared storage, one tab opening the editor emptied
// these for every other tab: a colour bound there then drew nothing.
const OWN = [ 'globals', 'kit-elements-defaults' ];

export default class TabStorage extends LocalStorage {
	// Kept as text, so every reader gets a copy of its own, as from the browser's storage.
	own = {};

	getItem( key ) {
		if ( ! OWN.includes( key ) ) {
			return super.getItem( key );
		}

		return key in this.own ? JSON.parse( this.own[ key ] ) : null;
	}

	setItem( key, value ) {
		if ( ! OWN.includes( key ) ) {
			return super.setItem( key, value );
		}

		this.own[ key ] = JSON.stringify( value );
	}

	removeItem( key ) {
		if ( ! OWN.includes( key ) ) {
			return super.removeItem( key );
		}

		delete this.own[ key ];
	}

	getAll() {
		const all = super.getAll();

		OWN.forEach( ( key ) => {
			delete all[ key ];

			if ( key in this.own ) {
				all[ key ] = this.getItem( key );
			}
		} );

		return all;
	}
}
