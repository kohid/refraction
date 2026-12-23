import BaseElementModel from './base-element-model';

var ColumnSettingsModel = require( 'refraction-elements/models/column-settings' ),
	ElementModel;

/**
 * @name ElementModel
 */
ElementModel = BaseElementModel.extend( {
	defaults: {
		id: '',
		elType: '',
		isInner: false,
		isLocked: false,
		settings: {},
		defaultEditSettings: {
			defaultEditRoute: 'content',
		},
		interactions: {},
	},

	remoteRender: false,
	_htmlCache: null,
	_jqueryXhr: null,
	renderOnLeave: false,

	initialize( options ) {
		var elType = this.get( 'elType' ),
			elements = this.get( 'elements' );

		if ( undefined !== elements ) {
			var ElementsCollection = require( 'refraction-elements/collections/elements' );

			this.set( 'elements', new ElementsCollection( elements ) );
		}

		if ( 'widget' === elType ) {
			this.remoteRender = true;
			this.setHtmlCache( options.htmlCache || '' );
		}

		// No need this variable anymore
		delete options.htmlCache;

		// Make call to remote server as throttle function
		this.renderRemoteServer = _.throttle( this.renderRemoteServer, 1000 );

		this.initSettings();

		this.initEditSettings();

		this.on( {
			destroy: this.onDestroy,
			'editor:close': this.onCloseEditor,
		} );
	},

	initSettings() {
		var elType = this.get( 'elType' ),
			settings = this.get( 'settings' ),
			settingModels = {
				column: ColumnSettingsModel,
			},
			SettingsModel = settingModels[ elType ] || refractionModules.editor.elements.models.BaseSettings;

		if ( jQuery.isEmptyObject( settings ) ) {
			settings = structuredClone( settings );
		}

		if ( 'widget' === elType ) {
			settings.widgetType = this.get( 'widgetType' );
		}

		settings = { ...settings, elType }; // Create a shallow copy as elType is sometimes read only when trying to drop a widget preset.
		settings.isInner = this.get( 'isInner' );

		// Allow passing custom `_title` from model.
		const customTitle = this.get( '_title' );

		if ( customTitle ) {
			settings._title = customTitle;
		}

		settings = new SettingsModel( settings, {
			controls: refraction.getElementControls( this ),
		} );

		this.set( 'settings', settings );

		refractionFrontend.config.elements.data[ this.cid ] = settings;
	},

	initEditSettings() {
		var editSettings = new Backbone.Model( this.get( 'defaultEditSettings' ) );

		this.set( 'editSettings', editSettings );

		refractionFrontend.config.elements.editSettings[ this.cid ] = editSettings;
	},

	setSetting( key, value ) {
		var settings = this.get( 'settings' );

		if ( 'object' !== typeof key ) {
			var keyParts = key.split( '.' ),
				isRepeaterKey = 3 === keyParts.length;

			key = keyParts[ 0 ];

			if ( isRepeaterKey ) {
				settings = settings.get( key ).models[ keyParts[ 1 ] ];

				key = keyParts[ 2 ];
			}
		}

		settings.setExternalChange( key, value );
	},

	getSetting( key ) {
		var keyParts = key.split( '.' ),
			isRepeaterKey = 3 === keyParts.length,
			settings = this.get( 'settings' );

		key = keyParts[ 0 ];

		var value = settings.get( key );

		if ( undefined === value ) {
			return '';
		}

		if ( isRepeaterKey ) {
			value = value.models[ keyParts[ 1 ] ].get( keyParts[ 2 ] );
		}

		return value;
	},

	setHtmlCache( htmlCache ) {
		this._htmlCache = htmlCache;
	},

	getHtmlCache() {
		return this._htmlCache;
	},

	getDefaultTitle() {
		return refraction.getElementData( this ).title;
	},

	getTitle() {
		// A nested widget's slide or item (Showcase Wheel, carousels, tabs...): the name in the widget's list.
		const itemTitle = this.getNestedItemTitle();

		if ( itemTitle ) {
			return itemTitle;
		}

		const editorSettings = this.get( 'editor_settings' );
		let title = editorSettings?.title || this.getSetting( '_title' ) || this.getSetting( 'presetTitle' );

		const custom = this.get( 'custom' );

		if ( ! title && ( custom?.isPreset ?? false ) ) {
			return this.get( 'title' ) || title;
		}

		if ( ! title ) {
			title = this.getDefaultTitle();
		}

		return title;
	},

	/**
	 * The name of this container's item in its nested widget's list (Slides, Tabs, Items), or ''. The list is what the
	 * widget shows and orders, so Structure follows it when items are added, moved or renamed (0.138.0).
	 *
	 * @return {string} The item's title.
	 */
	getNestedItemTitle() {
		if ( 'container' !== this.get( 'elType' ) ) {
			return '';
		}

		const item = refraction.helpers.getNestedItem?.( this.get( 'id' ) );

		if ( ! item ) {
			return '';
		}

		const title = String( item.item.settings.get( item.titleKey ) || '' ).trim();
		const names = refraction.helpers.nestedDefaultTitle( item.owner );

		if ( ! names || ! names.test( title ) ) {
			return title;
		}

		// Still a default name ("Slide #4"): its number among the rows still named by default, also on a page saved
		// before 0.138.0.
		const rows = item.owner.repeaters[ item.name ].children.slice( 0, item.index + 1 );

		return names.at( rows.filter( ( row ) => names.test( row.settings.get( item.titleKey ) ) ).length );
	},

	getVisibility() {
		if ( refraction.helpers.isAtomicWidget( this ) ) {
			return !! this.get( 'editor_settings' )?.is_hidden;
		}

		return !! this.get( 'hidden' );
	},

	setVisibility( isHidden = false ) {
		if ( refraction.helpers.isAtomicWidget( this ) ) {
			const prevEditorSettings = this.get( 'editor_settings' ) || {};

			this.set( 'editor_settings', { ...prevEditorSettings, is_hidden: isHidden } );
		} else {
			this.set( 'hidden', isHidden );
		}
	},

	toggleVisibility() {
		const isHidden = this.getVisibility();

		this.setVisibility( ! isHidden );
	},

	getIcon() {
		const mainIcon = refraction.getElementData( this ).icon,
			custom = this.get( 'custom' );

		if ( custom?.isPreset ?? false ) {
			return this.attributes.custom.preset_settings.presetIcon || mainIcon;
		}

		const savedPresetIcon = this.getSetting( 'presetIcon' );

		if ( 'string' === typeof savedPresetIcon && '' !== savedPresetIcon.trim() ) {
			return savedPresetIcon;
		}

		return mainIcon;
	},

	createRemoteRenderRequest() {
		var data = this.toJSON();

		return refractionCommon.ajax.addRequest( 'render_widget', {
			unique_id: this.cid,
			data: {
				data,
			},
			success: this.onRemoteGetHtml.bind( this ),
		}, true ).jqXhr;
	},

	renderRemoteServer() {
		if ( ! this.remoteRender ) {
			return;
		}

		this.renderOnLeave = false;

		this.trigger( 'before:remote:render' );

		if ( this.isRemoteRequestActive() ) {
			this._jqueryXhr.abort();
		}

		this.textsAtRequest = this.textChanges || 0;
		this._jqueryXhr = this.createRemoteRenderRequest();
	},

	/**
	 * A text was changed in place (data binding), without a render. Markup asked for before that has the old text: it is
	 * asked for again, so letters typed while the server draws the widget are not lost.
	 */
	onTextChangedInPlace() {
		this.textChanges = ( this.textChanges || 0 ) + 1;

		if ( this.markupWaits ) {
			this.renderRemoteServer();
		}
	},

	isRemoteRequestActive() {
		return this._jqueryXhr && 4 !== this._jqueryXhr.readyState;
	},

	onRemoteGetHtml( data ) {
		if ( ( this.textChanges || 0 ) !== this.textsAtRequest && undefined !== this.textsAtRequest ) {
			this.renderRemoteServer();

			return;
		}

		// Until the view has drawn it (renders are throttled).
		this.markupWaits = true;
		this.setHtmlCache( data.render );
		this.trigger( 'remote:render' );
	},

	clone() {
		var newModel = new this.constructor( refractionCommon.helpers.cloneObject( this.attributes ) );

		newModel.set( 'id', refractionCommon.helpers.getUniqueId() );

		newModel.setHtmlCache( this.getHtmlCache() );

		var elements = this.get( 'elements' );

		if ( ! _.isEmpty( elements ) ) {
			newModel.set( 'elements', elements.clone() );
		}

		return newModel;
	},

	toJSON( options ) {
		options = options || {};

		// Call parent's toJSON method
		var data = Backbone.Model.prototype.toJSON.call( this );

		_.each( data, function( attribute, key ) {
			// A key that is removed below is not serialized first (for a container, `elements` is its whole subtree).
			if ( options.remove && options.remove.includes( key ) ) {
				return;
			}

			if ( attribute && attribute.toJSON ) {
				data[ key ] = attribute.toJSON( options );
			}
		} );

		if ( options.copyHtmlCache ) {
			data.htmlCache = this.getHtmlCache();
		} else {
			delete data.htmlCache;
		}

		if ( options.remove ) {
			options.remove.forEach( ( key ) => delete data[ key ] );
		}

		return data;
	},

	onCloseEditor() {
		if ( this.renderOnLeave ) {
			this.renderRemoteServer();
		}
	},

	onDestroy() {
		// Clean the memory for all use instances
		var settings = this.get( 'settings' ),
			elements = this.get( 'elements' );

		if ( undefined !== elements ) {
			_.each( _.clone( elements.models ), function( model ) {
				model.destroy();
			} );
		}

		settings.destroy();
	},

} );

ElementModel.prototype.sync = ElementModel.prototype.fetch = ElementModel.prototype.save = _.noop;

module.exports = ElementModel;
