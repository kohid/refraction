import Dependency from 'refraction-api/modules/hooks/data/dependency';

export class IsPasteEnabled extends Dependency {
	getCommand() {
		return 'document/elements/paste';
	}

	getId() {
		return 'is-paste-enabled';
	}

	getConditions( args ) {
		return ! args.rebuild;
	}

	apply( args ) {
		const { containers = [ args.container ] } = args;
		const { isPasteEnabled } = $e.components.get( 'document/elements' ).utils;

		// A design from elsewhere comes with the command: what was copied in this editor says nothing about it.
		if ( 'rawdata' === args.storageType ) {
			let design = null;

			try {
				design = JSON.parse( args.data );
			} catch ( e ) {
				return false;
			}

			return containers.some( ( container ) => isPasteEnabled( container, design ) );
		}

		return containers.some( ( container ) => isPasteEnabled( container ) );
	}
}

export default IsPasteEnabled;
