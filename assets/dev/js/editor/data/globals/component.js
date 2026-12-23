import ComponentBase from 'refraction-api/modules/component-base';
import TypographyComponent from './typography/component';
import ColorsComponent from './colors/component';

import * as commandsData from './commands/data/';

export default class Component extends ComponentBase {
	__construct( args = {} ) {
		super.__construct( args );

		refractionCommon.elements.$window.on( 'refraction:loaded', () => this.setGlobalData( refraction.config.globals.items ) );
	}

	getNamespace() {
		return 'globals';
	}

	registerAPI() {
		$e.components.register( new TypographyComponent( { manager: this } ) );
		$e.components.register( new ColorsComponent( { manager: this } ) );

		super.registerAPI();
	}

	defaultData() {
		return this.importCommands( commandsData );
	}

	/**
	 * The site's Global Colors and Fonts as the editor uses them now: the globe lists and every bound setting's CSS read
	 * them, so this is never left empty (a bound colour would draw nothing).
	 *
	 * @return {{colors?: Object, typography?: Object}} Items by id.
	 */
	getGlobalData() {
		return $e.data.getCache( this, 'globals/index' ) || {};
	}

	setGlobalData( data ) {
		$e.data.deleteCache( this, 'globals/index' );

		// Without a list, the next one to need it asks the server.
		if ( data?.colors ) {
			$e.data.setCache( this, 'globals/index', {}, data );
		}
	}
}
