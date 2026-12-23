var BaseSettingsModel;

/**
 * @name BaseSettingsModel
 */
BaseSettingsModel = Backbone.Model.extend( {
	options: {},

	initialize( data, options ) {
		var self = this;

		// Keep the options for cloning
		self.options = options;

		self.controls = refraction.mergeControlsSettings( options.controls, true );

		self.validators = {};

		if ( ! self.controls ) {
			return;
		}

		var attrs = data || {},
			defaults = {};

		_.each( self.controls, function( control ) {
			// Check features since they does not exist in tests.
			var isUIControl = control.features && -1 !== control.features.indexOf( 'ui' );

			if ( isUIControl ) {
				return;
			}
			var controlName = control.name;

			if ( 'object' === typeof control.default ) {
				defaults[ controlName ] = structuredClone( control.default );
			} else {
				defaults[ controlName ] = control.default;
			}

			var isDynamicControl = control.dynamic && control.dynamic.active,
				hasDynamicSettings = isDynamicControl && attrs.__dynamic__ && attrs.__dynamic__[ controlName ];

			if ( isDynamicControl && ! hasDynamicSettings && control.dynamic.default ) {
				if ( ! attrs.__dynamic__ ) {
					attrs.__dynamic__ = {};
				}

				attrs.__dynamic__[ controlName ] = control.dynamic.default;

				hasDynamicSettings = true;
			}

			// Check if the value is a plain object ( and not an array )
			var isMultipleControl = jQuery.isPlainObject( control.default );

			if ( undefined !== attrs[ controlName ] && isMultipleControl && ! _.isObject( attrs[ controlName ] ) && ! hasDynamicSettings ) {
				refractionCommon.debug.addCustomError(
					new TypeError( 'An invalid argument supplied as multiple control value' ),
					'InvalidElementData',
					'Element `' + ( self.get( 'widgetType' ) || self.get( 'elType' ) ) + '` got <' + attrs[ controlName ] + '> as `' + controlName + '` value. Expected array or object.',
				);

				delete attrs[ controlName ];
			}

			if ( undefined === attrs[ controlName ] ) {
				attrs[ controlName ] = defaults[ controlName ];
			}
		} );

		self.defaults = defaults;

		self.handleRepeaterData( attrs );

		self.set( attrs );
	},

	convertRepeaterValueToCollection( attrs, repeaterControl ) {
		return new Backbone.Collection( attrs[ repeaterControl.name ], {
			model( attributes, options ) {
				options = options || {};

				options.controls = {};

				Object.values( repeaterControl.fields ).forEach( ( item ) => {
					options.controls[ item.name ] = item;
				} );

				// TODO: Cannot be deleted, since it handle repeater items after repeater widget creation.
				if ( ! attributes._id ) {
					attributes._id = refractionCommon.helpers.getUniqueId();
				}

				return new BaseSettingsModel( attributes, options );
			},
		} );
	},

	handleRepeaterData( attrs ) {
		const self = this;

		_.each( this.controls, function( field ) {
			if ( field.is_repeater ) {
				// TODO: Apply defaults on each field in repeater fields
				if ( ! ( attrs[ field.name ] instanceof Backbone.Collection ) ) {
					attrs[ field.name ] = self.convertRepeaterValueToCollection( attrs, field );
				}
			}
		} );
	},

	getFontControls() {
		return this.getControlsByType( 'font' );
	},

	getIconsControls() {
		return this.getControlsByType( 'icons' );
	},

	getControlsByType( type ) {
		return _.filter( this.getActiveControls(), ( control ) => {
			return type === control.type;
		} );
	},

	getStyleControls( controls, attributes ) {
		var self = this;

		// No deep copy: each control is shallow-copied below before anything is set on it, and the CSS parser only
		// reads. Deep-copying every active control on every render was a large part of the Edit Mode load time.
		controls = self.getActiveControls( controls, attributes );

		var styleControls = [];

		jQuery.each( controls, function() {
			var control = this,
				controlDefaultSettings = refraction.config.controls[ control.type ],
				hasSelectors = ! _.isEmpty( control.selectors );

			control = jQuery.extend( {}, controlDefaultSettings, control );

			if ( control.fields ) {
				var styleFields = [];

				if ( ! ( self.attributes[ control.name ] instanceof Backbone.Collection ) ) {
					self.attributes[ control.name ] = self.convertRepeaterValueToCollection( self.attributes, control );
				}

				self.attributes[ control.name ].each( function( item ) {
					styleFields.push( self.getStyleControls( control.fields, item.attributes ) );
				} );

				control.styleFields = styleFields;
			}

			if ( control.fields || ( control.dynamic?.active ) || self.isGlobalControl( control, controls ) || hasSelectors ) {
				styleControls.push( control );
			}
		} );

		return styleControls;
	},

	isGlobalControl( control, controls ) {
		let controlGlobalKey = control.name;

		if ( control.groupType ) {
			controlGlobalKey = control.groupPrefix + control.groupType;
		}

		const globalControl = controls[ controlGlobalKey ];

		if ( ! globalControl?.global?.active ) {
			return false;
		}

		const globalValue = this.attributes.__globals__?.[ controlGlobalKey ];

		return !! globalValue;
	},

	isStyleControl( attribute, controls ) {
		controls = controls || this.controls;

		var currentControl = _.find( controls, function( control ) {
			return attribute === control.name;
		} );

		return currentControl && ! _.isEmpty( currentControl.selectors );
	},

	getClassControls( controls ) {
		controls = controls || this.controls;

		return _.filter( controls, function( control ) {
			return ! _.isUndefined( control.prefix_class );
		} );
	},

	isClassControl( attribute ) {
		var currentControl = _.find( this.controls, function( control ) {
			return attribute === control.name;
		} );

		return currentControl && ! _.isUndefined( currentControl.prefix_class );
	},

	getControl( id ) {
		return _.find( this.controls, function( control ) {
			return id === control.name;
		} );
	},

	getActiveControls( controls, attributes ) {
		const activeControls = {};

		if ( ! controls ) {
			controls = this.controls;
		}

		if ( ! attributes ) {
			attributes = this.attributes;
		}

		attributes = this.parseGlobalSettings( attributes, controls );

		jQuery.each( controls, ( controlKey, control ) => {
			if ( refraction.helpers.isActiveControl( control, attributes, controls ) ) {
				activeControls[ controlKey ] = control;
			}
		} );

		return activeControls;
	},

	clone() {
		return new BaseSettingsModel( refractionCommon.helpers.cloneObject( this.attributes ), refractionCommon.helpers.cloneObject( this.options ) );
	},

	setExternalChange( key, value ) {
		var self = this,
			settingsToChange;

		if ( 'object' === typeof key ) {
			settingsToChange = key;
		} else {
			settingsToChange = {};

			settingsToChange[ key ] = value;
		}

		self.set( settingsToChange );

		jQuery.each( settingsToChange, function( changedKey, changedValue ) {
			self.trigger( 'change:external:' + changedKey, changedValue );
		} );
	},

	parseDynamicSettings( settings, options, controls ) {
		var self = this;

		controls = controls || this.controls;

		// No dynamic tag is set and there are no repeater rows that could hold one: nothing to replace, so the settings
		// are returned as they are (callers only read them) instead of being copied on every render.
		if ( ! this.hasDynamicValues( settings || self.attributes ) && ! this.hasRepeaterRows( settings || self.attributes, controls ) ) {
			return settings || self.attributes;
		}

		settings = refractionCommon.helpers.cloneObject( settings || self.attributes );

		options = options || {};

		jQuery.each( controls, function() {
			var control = this,
				valueToParse;

			if ( control.is_repeater ) {
				valueToParse = settings[ control.name ];
				valueToParse.forEach( function( value, key ) {
					valueToParse[ key ] = self.parseDynamicSettings( value, options, control.fields );
				} );

				return;
			}

			valueToParse = settings.__dynamic__ && settings.__dynamic__[ control.name ];

			if ( ! valueToParse ) {
				return;
			}

			var dynamicSettings = control.dynamic;

			if ( undefined === dynamicSettings ) {
				dynamicSettings = refraction.config.controls[ control.type ].dynamic;
			}

			if ( ! dynamicSettings || ! dynamicSettings.active ) {
				return;
			}

			var dynamicValue;

			try {
				dynamicValue = refraction.dynamicTags.parseTagsText( valueToParse, dynamicSettings, refraction.dynamicTags.getTagDataContent );
			} catch ( error ) {
				if ( refraction.dynamicTags.CACHE_KEY_NOT_FOUND_ERROR !== error.message ) {
					throw error;
				}

				dynamicValue = '';

				if ( options.onServerRequestStart ) {
					options.onServerRequestStart();
				}

				refraction.dynamicTags.refreshCacheFromServer( function() {
					if ( options.onServerRequestEnd ) {
						options.onServerRequestEnd();
					}
				} );
			}

			if ( dynamicSettings.property ) {
				settings[ control.name ][ dynamicSettings.property ] = dynamicValue;
			} else {
				settings[ control.name ] = dynamicValue;
			}
		} );

		return settings;
	},

	hasGlobalValues( settings ) {
		const globals = settings?.__globals__;

		return !! globals && Object.values( globals ).some( Boolean );
	},

	hasDynamicValues( settings ) {
		const dynamic = settings?.__dynamic__;

		return !! dynamic && Object.values( dynamic ).some( Boolean );
	},

	/**
	 * Whether any repeater of these controls has rows in these settings. Modules add repeaters to every element
	 * (they are nearly always empty), so this checks the rows, not only the controls.
	 *
	 * @param {Object}       settings Settings values.
	 * @param {Object|Array} controls Controls.
	 * @return {boolean} Whether there are repeater rows.
	 */
	hasRepeaterRows( settings, controls ) {
		BaseSettingsModel.repeaterNames = BaseSettingsModel.repeaterNames || new WeakMap();

		let names = BaseSettingsModel.repeaterNames.get( controls );

		if ( ! names ) {
			names = _.filter( controls, ( control ) => control.is_repeater ).map( ( control ) => control.name );

			BaseSettingsModel.repeaterNames.set( controls, names );
		}

		return names.some( ( name ) => settings?.[ name ]?.length > 0 );
	},

	parseGlobalSettings( settings, controls ) {
		controls = controls || this.controls;

		// Nothing to replace: no global value is set and no repeater has rows that could hold one. The settings
		// are returned as they are (callers only read them) instead of being copied, which this did several times per
		// element on every render.
		if ( ! this.hasGlobalValues( settings ) && ! this.hasRepeaterRows( settings, controls ) ) {
			return settings;
		}

		// Only top-level values are replaced below, so without repeater rows a shallow copy is enough.
		settings = this.hasRepeaterRows( settings, controls ) ? refractionCommon.helpers.cloneObject( settings ) : { ...settings };

		jQuery.each( controls, ( index, control ) => {
			let valueToParse;

			if ( control.is_repeater ) {
				valueToParse = settings[ control.name ];

				valueToParse.forEach( ( value, key ) => {
					valueToParse[ key ] = this.parseGlobalSettings( value, control.fields );
				} );

				return;
			}

			valueToParse = settings.__globals__?.[ control.name ];

			if ( ! valueToParse ) {
				return;
			}

			let globalSettings = control.global;

			if ( undefined === globalSettings ) {
				globalSettings = refraction.config.controls[ control.type ].global;
			}

			if ( ! globalSettings?.active ) {
				return;
			}

			const { command, args } = $e.data.commandExtractArgs( valueToParse ),
				globalValue = $e.data.getCache( $e.components.get( 'globals' ), command, args.query );

			if ( control.groupType ) {
				settings[ control.name ] = 'custom';
			} else {
				settings[ control.name ] = globalValue;
			}
		} );

		return settings;
	},

	removeDataDefaults( data, controls ) {
		Object.keys( data ).forEach( ( key ) => {
			const control = controls[ key ];

			if ( ! control ) {
				return;
			}

			// TODO: use `save_default` in text|textarea controls.
			if ( control.save_default || ( ( 'text' === control.type || 'textarea' === control.type ) && data[ key ] ) ) {
				return;
			}

			if ( control.is_repeater ) {
				data[ key ].forEach( ( repeaterRow ) => {
					this.removeDataDefaults( repeaterRow, control.fields );
				} );

				return;
			}

			if ( _.isEqual( data[ key ], control.default ) ) {
				delete data[ key ];
			}
		} );
	},

	toJSON( options ) {
		var data = Backbone.Model.prototype.toJSON.call( this );

		options = options || {};

		delete data.widgetType;
		delete data.elType;
		delete data.isInner;

		// Not _.each(): it takes settings with one named "length" (Post Excerpt's word count) for a list.
		Object.entries( data ).forEach( ( [ key, attribute ] ) => {
			if ( attribute && attribute.toJSON ) {
				data[ key ] = attribute.toJSON();
			}
		} );

		if ( options.remove && -1 !== options.remove.indexOf( 'default' ) ) {
			this.removeDataDefaults( data, this.controls );
		}

		return structuredClone( data );
	},
} );

/**
 * @name BaseSettingsModel
 */
module.exports = BaseSettingsModel;
