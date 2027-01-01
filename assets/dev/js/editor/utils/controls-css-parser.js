var Stylesheet = require( 'refraction-editor-utils/stylesheet' ),
	ControlsCSSParser;

ControlsCSSParser = refractionModules.ViewModule.extend( {
	stylesheet: null,

	getDefaultSettings() {
		return {
			id: 0,
			context: null,
			settingsModel: null,
			dynamicParsing: {},
		};
	},

	getDefaultElements() {
		const id = `refraction-style-${ this.getSettings( 'id' ) }`;

		let $stylesheet = refraction.$previewContents.find( `#${ id }` );

		if ( ! $stylesheet.length ) {
			$stylesheet = jQuery( '<style>', { id } );
		}

		return {
			$stylesheetElement: $stylesheet,
		};
	},

	initStylesheet() {
		const breakpoints = refractionFrontend.config.responsive.activeBreakpoints;

		this.stylesheet = new Stylesheet();

		Object.entries( breakpoints ).forEach( ( [ breakpointName, breakpointConfig ] ) => {
			this.stylesheet.addDevice( breakpointName, breakpointConfig.value );
		} );
	},

	/**
	 * @param {Array}  styleControls
	 * @param {Object} values
	 * @param {Object} controls
	 * @param {Array}  placeholders
	 * @param {Array}  replacements
	 * @param {Object} [itemGlobals] For a repeater item: its own global links (an item keeps them in its own
	 *                               __globals__; the element's do not apply to it).
	 */
	addStyleRules( styleControls, values, controls, placeholders, replacements, itemGlobals ) {
		// If the current element contains dynamic values, parse these values
		const dynamicParsedValues = this.getSettings( 'settingsModel' ).parseDynamicSettings( values, this.getSettings( 'dynamicParsing' ), styleControls );

		_.each( styleControls, ( control ) => {
			if ( control.styleFields && control.styleFields.length ) {
				this.addRepeaterControlsStyleRules( values[ control.name ], control.styleFields, control.fields, placeholders, replacements );
			}

			// If a dynamic tag includes controls with CSS implementations, Take their CSS and apply it.
			if ( control.dynamic?.active && values.__dynamic__?.[ control.name ] ) {
				this.addDynamicControlStyleRules( values.__dynamic__[ control.name ], control );
			}

			if ( ! control.selectors ) {
				return;
			}

			const context = this.getSettings( 'context' );
			let globalKeys;

			if ( itemGlobals ) {
				globalKeys = itemGlobals;
			} else if ( context ) {
				globalKeys = context.model.get( 'settings' ).get( '__globals__' );
			}

			this.addControlStyleRules( control, dynamicParsedValues, controls, placeholders, replacements, globalKeys );
		} );
	},

	addControlStyleRules( control, values, controls, placeholders, replacements, globalKeys ) {
		let globalKey;

		if ( globalKeys ) {
			let controlGlobalKey = control.name;

			if ( control.groupType ) {
				controlGlobalKey = control.groupPrefix + control.groupType;
			}

			globalKey = globalKeys[ controlGlobalKey ];
		}

		let value;

		if ( ! globalKey ) {
			value = this.getStyleControlValue( control, values );

			if ( undefined === value ) {
				return;
			}
		}

		const isButtonDefault = ! globalKey && this.isButtonDefault( control, values );

		const ownValue = value;

		_.each( control.selectors, ( cssProperty, selector ) => {
			var outputCssProperty;

			if ( ! globalKey ) {
				value = this.getSizeForChangedParts( control, ownValue, cssProperty, controls, values );
			}

			if ( isButtonDefault ) {
				selector = selector.replaceAll( '{{WRAPPER}}', ':where(body:not(.rf-theme-buttons)) {{WRAPPER}}' );
			}

			if ( globalKey ) {
				const selectorGlobalValue = this.getSelectorGlobalValue( control, globalKey );

				if ( selectorGlobalValue ) {
					if ( 'font' === control.type ) {
						$e.data.get( globalKey ).then( ( response ) => {
							refraction.helpers.enqueueFont( response.data.value.typography_font_family );
						} );
					}

					// A color goes where {{VALUE}} is (0.172.0, as core/files/css/base.php): "border-top: 1px solid {{VALUE}}"
					// keeps its width and style, and the string's other declarations stay as written.
					if ( 'color' === control.type && cssProperty.includes( '{{VALUE}}' ) ) {
						outputCssProperty = cssProperty.replace( /\{\{VALUE\}\}/g, selectorGlobalValue );
					} else {
						// This regex handles a case where a control's selector property value includes more than one CSS selector.
						// Example: 'selector' => 'background: {{VALUE}}; background-color: {{VALUE}};'.
						// Each declaration keeps its !important (a global would otherwise lose to what it had to beat).
						outputCssProperty = cssProperty.replace( /(:)[^;]+(;?)/g, ( match, colon, end ) => colon + selectorGlobalValue + ( /!\s*important/i.test( match ) ? ' !important' : '' ) + end );
					}
				}
			} else {
				try {
					if ( this.unitHasCustomSelector( control, value ) ) {
						cssProperty = control.unit_selectors_dictionary[ value.unit ];
					}

					if ( this.shouldDoUpgradeMap( control, value ) ) {
						control.upgrade_conversion_map?.new_keys.forEach( ( key ) => {
							value[ key ] = '' + value[ control.upgrade_conversion_map.old_key ];
						} );
					}

					outputCssProperty = cssProperty.replace( /{{(?:([^.}]+)\.)?([^}| ]*)(?: *\|\| *(?:([^.}]+)\.)?([^}| ]*) *)*}}/g, ( originalPhrase, controlName, placeholder, fallbackControlName, fallbackValue ) => {
						const externalControlMissing = controlName && ! controls[ controlName ];

						let parsedValue = '';

						if ( ! externalControlMissing ) {
							parsedValue = this.parsePropertyPlaceholder( control, value, controls, values, placeholder, controlName );
						}

						if ( ! parsedValue && 0 !== parsedValue ) {
							if ( fallbackValue ) {
								parsedValue = fallbackValue;

								const stringValueMatches = parsedValue.match( /^(['"])(.*)\1$/ );

								if ( stringValueMatches ) {
									parsedValue = stringValueMatches[ 2 ];
								} else if ( ! isFinite( parsedValue ) ) {
									if ( fallbackControlName && ! controls[ fallbackControlName ] ) {
										return '';
									}

									parsedValue = this.parsePropertyPlaceholder( control, value, controls, values, fallbackValue, fallbackControlName );
								}
							}

							if ( ! parsedValue && 0 !== parsedValue ) {
								if ( externalControlMissing ) {
									return '';
								}

								throw '';
							}
						}

						if ( 'font' === control.type ) {
							refraction.helpers.enqueueFont( parsedValue );
						}

						if ( '__EMPTY__' === parsedValue ) {
							parsedValue = '';
						}

						return parsedValue;
					} );
				} catch ( e ) {
					return;
				}
			}

			if ( _.isEmpty( outputCssProperty ) ) {
				return;
			}

			var devicePattern = /^(?:\([^)]+\)){1,2}/,
				deviceRules = selector.match( devicePattern ),
				query = {};

			if ( deviceRules ) {
				deviceRules = deviceRules[ 0 ];

				selector = selector.replace( devicePattern, '' );

				var pureDevicePattern = /\(([^)]+)\)/g,
					pureDeviceRules = [],
					matches;

				matches = pureDevicePattern.exec( deviceRules );
				while ( matches ) {
					pureDeviceRules.push( matches[ 1 ] );
					matches = pureDevicePattern.exec( deviceRules );
				}

				_.each( pureDeviceRules, ( deviceRule ) => {
					if ( 'desktop' === deviceRule ) {
						return;
					}

					var device = deviceRule.replace( /\+$/, '' ),
						endPoint = device === deviceRule ? 'max' : 'min';

					query[ endPoint ] = device;
				} );
			}

			_.each( placeholders, ( placeholder, index ) => {
				// Check if it's a RegExp
				var regexp = placeholder.source ? placeholder.source : placeholder,
					placeholderPattern = new RegExp( regexp, 'g' );

				selector = selector.replace( placeholderPattern, replacements[ index ] );
			} );

			if ( ! Object.keys( query ).length && control.responsive ) {
				query = _.pick( refractionCommon.helpers.cloneObject( control.responsive ), [ 'min', 'max' ] );

				if ( 'desktop' === query.max ) {
					delete query.max;
				}
			}

			this.stylesheet.addRules( selector, outputCssProperty, query );
		} );
	},

	/**
	 * A Button's color that nobody chose. It is written here for the Button itself, as heavy as a chosen one, while on the
	 * site it is a light rule for all Buttons. With Site Settings > Buttons > Use as the default on (the class on the
	 * page), it has to give way to those, as it does on the site.
	 *
	 * @param {Object} control
	 * @param {Object} values
	 */
	isButtonDefault( control, values ) {
		return !! control.global?.default &&
			! values[ control.name ] &&
			! values.__globals__?.[ control.name ] &&
			'button' === this.getSettings( 'context' )?.model?.get( 'widgetType' );
	},

	unitHasCustomSelector( control, value ) {
		return control.unit_selectors_dictionary && undefined !== control.unit_selectors_dictionary[ value.unit ];
	},

	shouldDoUpgradeMap( control, value ) {
		return control.upgrade_conversion_map &&
			!! value.hasOwnProperty( control.upgrade_conversion_map.old_key ) &&
			'' !== value[ control.upgrade_conversion_map.old_key ] &&
			! value.hasOwnProperty( control.upgrade_conversion_map.new_keys[ 0 ] );
	},

	parsePropertyPlaceholder( control, value, controls, values, placeholder, parserControlName ) {
		if ( parserControlName ) {
			if ( control.responsive && controls[ parserControlName ] ) {
				const deviceSuffix = refraction.conditions.getResponsiveControlDeviceSuffix( control.responsive );

				control = _.findWhere( controls, { name: parserControlName + deviceSuffix } ) ??
					_.findWhere( controls, { name: parserControlName } );

				if ( deviceSuffix && [ 'color', 'slider' ].includes( control.type ) ) {
					control = this.getNearestSetControl( parserControlName, control, controls, values );
				}
			} else {
				control = _.findWhere( controls, { name: parserControlName } );
			}

			value = this.getStyleControlValue( control, values );
		}

		return refraction.getControlView( control.type ).getStyleValue( placeholder, value, control );
	},

	/**
	 * The color or size a screen size uses when it has none of its own: the next larger screen's, up to the desktop's
	 * (the same as Files\CSS\Base::get_nearest_set_control()).
	 * @param {string} name
	 * @param {Object} control
	 * @param {Object} controls
	 * @param {Object} values
	 * @return {Object} The control whose value is used.
	 */
	getNearestSetControl( name, control, controls, values ) {
		const larger = refraction.breakpoints.getActiveBreakpointsList( { largeToSmall: false, withDesktop: false } )
				.filter( ( device ) => 'widescreen' !== device )
				.map( ( device ) => `${ name }_${ device }` ),
			from = larger.indexOf( control.name ),
			candidates = [ ...( -1 === from ? [] : larger.slice( from ) ), name ]
				.map( ( candidate ) => _.findWhere( controls, { name: candidate } ) )
				.filter( Boolean );

		return candidates.find( ( candidate ) => this.isSetValue( this.getStyleControlValue( candidate, values ) ) ) ?? candidates[ candidates.length - 1 ];
	},

	// A size is saved with its unit, also when no number was chosen.
	isSetValue( value ) {
		return ! [ undefined, null, '' ].includes( value && 'object' === typeof value && 'unit' in value ? value.size : value );
	},

	/**
	 * A rule made of several settings, where a smaller screen changes another one than the setting that writes the rule
	 * (a gradient's places, not its angle): the next larger screen's own size (the same as
	 * Files\CSS\Base::get_size_for_changed_parts()).
	 * @param {Object} control
	 * @param {*}      value
	 * @param {string} cssProperty
	 * @param {Object} controls
	 * @param {Object} values
	 * @return {*} The value the rule is written with.
	 */
	getSizeForChangedParts( control, value, cssProperty, controls, values ) {
		if ( 'slider' !== control.type || ! control.responsive || this.isSetValue( value ) ) {
			return value;
		}

		const suffix = refraction.conditions.getResponsiveControlDeviceSuffix( control.responsive );

		if ( ! suffix || ! control.name.endsWith( suffix ) ) {
			return value;
		}

		const name = control.name.slice( 0, -suffix.length ),
			changed = [ ...cssProperty.matchAll( /{{([^.}]+)\./g ) ].some( ( [ , part ] ) => {
				const other = _.findWhere( controls, { name: part + suffix } );

				return other && this.isSetValue( this.getStyleControlValue( other, values ) );
			} );

		return changed && _.findWhere( controls, { name } )
			? this.getStyleControlValue( this.getNearestSetControl( name, control, controls, values ), values )
			: value;
	},

	getStyleControlValue( control, values ) {
		const container = this.getSettings()?.context?.container,
			isGlobalApplied = container?.isGlobalApplied( control.name ),
			globalKey = values.__globals__?.[ control.name ] || control.global?.default;

		// Set a global value only if it is applied.
		if ( isGlobalApplied && globalKey ) {
			// When the control itself has no global value, but it refers to another control global value
			return this.getSelectorGlobalValue( control, globalKey );
		}

		let value = values[ control.name ];

		if ( control.selectors_dictionary ) {
			value = control.selectors_dictionary[ value ] || value;
		}

		if ( ! _.isNumber( value ) && _.isEmpty( value ) ) {
			return;
		}

		return value;
	},

	getSelectorGlobalValue( control, globalKey ) {
		const globalArgs = $e.data.commandExtractArgs( globalKey ),
			data = $e.data.getCache( $e.components.get( 'globals' ), globalArgs.command, globalArgs.args.query );

		if ( ! data?.value ) {
			return;
		}

		const id = data.id;

		let value;

		// It's a global settings with additional controls in group.
		if ( control.groupType ) {
			// A regex containing all of the active breakpoints' prefixes ('_mobile', '_tablet' etc.).
			const responsivePrefixRegex = refraction.breakpoints.getActiveMatchRegex();

			let propertyName = control.name.replace( control.groupPrefix, '' ).replace( responsivePrefixRegex, '' );

			if ( ! data.value[ refraction.config.kit_config.typography_prefix + propertyName ] ) {
				return;
			}

			propertyName = propertyName.replace( '_', '-' );

			value = `var( --e-global-${ control.groupType }-${ id }-${ propertyName } )`;

			if ( refraction.config.ui.defaultGenericFonts && control.groupPrefix + 'font_family' === control.name ) {
				value += `, ${ refraction.config.ui.defaultGenericFonts }`;
			}
		} else {
			value = `var( --e-global-${ control.type }-${ id } )`;
		}

		return value;
	},

	addRepeaterControlsStyleRules( repeaterValues, repeaterControlsItems, controls, placeholders, replacements ) {
		repeaterControlsItems.forEach( ( item, index ) => {
			const itemModel = repeaterValues.models[ index ],
				globals = itemModel.get( '__globals__' );

			this.addStyleRules(
				item,
				itemModel.attributes,
				controls,
				placeholders.concat( [ '{{CURRENT_ITEM}}' ] ),
				replacements.concat( [ '.refraction-repeater-item-' + itemModel.get( '_id' ) ] ),
				// An empty object, not undefined, so the element's own links are never used for the item.
				( globals && globals.toJSON ? globals.toJSON() : globals ) || {},
			);
		} );
	},

	addDynamicControlStyleRules( value, control ) {
		var self = this;

		refraction.dynamicTags.parseTagsText( value, control.dynamic, function( id, name, settings ) {
			var tag = refraction.dynamicTags.createTag( id, name, settings );

			if ( ! tag ) {
				return;
			}

			var tagSettingsModel = tag.model,
				styleControls = tagSettingsModel.getStyleControls();

			if ( ! styleControls.length ) {
				return;
			}

			self.addStyleRules( tagSettingsModel.getStyleControls(), tagSettingsModel.attributes, tagSettingsModel.controls, [ '{{WRAPPER}}' ], [ '#refraction-tag-' + id ] );
		} );
	},

	addStyleToDocument( position ) {
		const $head = refraction.$previewContents.find( 'head' );

		let insertMethod = 'append',
			$insertBy = $head;

		if ( position ) {
			const $targetElement = $head.children( position.of );

			if ( $targetElement.length ) {
				insertMethod = position.at;

				$insertBy = $targetElement;
			}
		}

		$insertBy[ insertMethod ]( this.elements.$stylesheetElement );

		const extraCSS = refraction.hooks.applyFilters( 'editor/style/styleText', '', this.getSettings( 'context' ) );

		this.elements.$stylesheetElement.text( this.stylesheet + extraCSS );
	},

	removeStyleFromDocument() {
		this.elements.$stylesheetElement.remove();
	},

	onInit() {
		refractionModules.ViewModule.prototype.onInit.apply( this, arguments );

		this.initStylesheet();
	},
} );

module.exports = ControlsCSSParser;
