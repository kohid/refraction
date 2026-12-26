import { svgLibrary, svgIconName, svgMarkup } from './icon-svg-bodies';
import ColorPicker from './color-picker';
import DocumentHelper from 'refraction-editor/document/helper-bc';
import ContainerHelper from 'refraction-editor-utils/container-helper';
import DOMPurify from 'dompurify';

/**
 * PHP (`Utils::get_allowed_html_wrapper_tags()`) is the single source of truth for this
 * list; it's localized via `refractionCommon.config`. If it's ever missing, fail closed
 * (no tags allowed) rather than fall back to a second hardcoded copy that could drift.
 */
function getAllowedHTMLWrapperTags() {
	const { allowedHTMLWrapperTags } = globalThis.refractionCommon?.config ?? {};

	return Array.isArray( allowedHTMLWrapperTags ) ? allowedHTMLWrapperTags : [];
}

module.exports = {
	container: ContainerHelper,
	document: DocumentHelper,

	_enqueuedFonts: {
		editor: [],
		preview: [],
	},
	_enqueuedIconFonts: [],
	_inlineSvg: [],

	elementsHierarchy: {
		document: {
			section: {
				column: {
					widget: null,
					section: null,
					container: {
						widget: null,
						container: null,
					},
				},
			},
		},
	},

	/**
	 * @param {string}                   url
	 * @param {jQuery}                   $document
	 * @param {{ crossOrigin: boolean }} options
	 */
	enqueueCSS( url, $document, options = {} ) {
		const selector = 'link[href="' + url + '"]';
		const link = document.createElement( 'link' );

		link.href = url;
		link.rel = 'stylesheet';
		link.type = 'text/css';

		if ( options.crossOrigin ) {
			link.crossOrigin = 'anonymous';
		}

		if ( ! $document ) {
			return;
		}

		if ( ! $document.find( selector ).length ) {
			$document.find( 'link' ).last().after( link );
		}
	},

	enqueuePreviewStylesheet( url ) {
		this.enqueueCSS( url, refraction.$previewContents );
	},

	enqueueEditorStylesheet( url ) {
		this.enqueueCSS( url, refractionCommon.elements.$document );
	},

	/**
	 * @param {string} url
	 * @deprecated since 2.6.0, use `refraction.helpers.enqueuePreviewStylesheet()` instead.
	 */
	enqueueStylesheet( url ) {
		refractionDevTools.deprecation.deprecated( 'refraction.helpers.enqueueStylesheet()', '2.6.0', 'refraction.helpers.enqueuePreviewStylesheet()' );
		this.enqueuePreviewStylesheet( url );
	},

	fetchInlineSvg( svgUrl, callback = false ) {
		fetch( svgUrl )
			.then( ( response ) => response.ok ? response.text() : '' )
			.then( ( data ) => {
				if ( callback ) {
					callback( data );
				}
			} );
	},

	getInlineSvg( value, view ) {
		if ( ! value.id ) {
			return;
		}

		if ( Object.prototype.hasOwnProperty.call( this._inlineSvg, value.id ) ) {
			return this._inlineSvg[ value.id ];
		}

		const self = this;
		this.fetchInlineSvg( value.url, ( data ) => {
			if ( data ) {
				self._inlineSvg[ value.id ] = data; // $( data ).find( 'svg' )[ 0 ].outerHTML;
				// The editor may have drawn the element again meanwhile: a destroyed view cannot render.
				if ( view && ! view.isDestroyed ) {
					view.render();
				}
				refraction.channels.editor.trigger( 'svg:insertion', data, value.id );
			}
		} );
	},

	enqueueIconFonts( iconType ) {
		if ( -1 !== this._enqueuedIconFonts.indexOf( iconType ) || !! refraction.config.icons_update_needed ) {
			return;
		}

		const iconSetting = this.getIconLibrarySettings( iconType );
		if ( ! iconSetting ) {
			return;
		}

		if ( iconSetting.enqueue ) {
			iconSetting.enqueue.forEach( ( assetURL ) => {
				const versionAddedURL = `${ assetURL }${ iconSetting?.ver ? '?ver=' + iconSetting.ver : '' }`;
				this.enqueuePreviewStylesheet( versionAddedURL );
				this.enqueueEditorStylesheet( versionAddedURL );
			} );
		}

		if ( iconSetting.url ) {
			const versionAddedURL = `${ iconSetting.url }${ iconSetting?.ver ? '?ver=' + iconSetting.ver : '' }`;
			this.enqueuePreviewStylesheet( versionAddedURL );
			this.enqueueEditorStylesheet( versionAddedURL );
		}

		this._enqueuedIconFonts.push( iconType );

		refraction.channels.editor.trigger( 'fontIcon:insertion', iconType, iconSetting );
	},

	getIconLibrarySettings( iconType ) {
		const iconSetting = refraction.config.icons.libraries.filter( ( library ) => iconType === library.name );
		if ( iconSetting[ 0 ] && iconSetting[ 0 ].name ) {
			return iconSetting[ 0 ];
		}
		return false;
	},

	/**
	 *
	 * @param {*}      view       - view to refresh if needed
	 * @param {*}      icon       - icon control data
	 * @param {*}      attributes - default {} - attributes to attach to rendered html tag
	 * @param {string} tag        - default i - html tag to render
	 * @param {*}      returnType - default value - return type
	 * @return {string|undefined|*} result
	 */
	renderIcon( view, icon, attributes = {}, tag = 'i', returnType = 'value' ) {
		if ( ! icon || ! icon.library ) {
			if ( 'object' === returnType ) {
				return {
					rendered: false,
				};
			}
			return;
		}

		const iconType = icon.library,
			iconValue = icon.value;
		if ( 'svg' === iconType ) {
			if ( 'panel' === returnType ) {
				return '<img src="' + iconValue.url + '">';
			}
			return {
				rendered: true,
				value: this.getInlineSvg( iconValue, view ),
			};
		}
		// Libraries drawn as inline SVG (Solar).
		const svgLib = svgLibrary( iconType );
		if ( svgLib ) {
			const name = svgIconName( svgLib, iconValue ),
				svg = ( name ? svgMarkup( svgLib, name, () => view && ! view.isDestroyed && view.render?.() ) : '' ) || '';

			if ( 'panel' === returnType || ! view ) {
				const plain = '<' + tag + ' class="' + ( svgLib.displayPrefix || 'rf-solar' ) + '">' + svg + '</' + tag + '>';

				return 'object' === returnType ? { rendered: true, value: plain } : plain;
			}

			const svgTagID = tag + refractionCommon.helpers.getUniqueId();
			view.addRenderAttribute( svgTagID, attributes );
			view.addRenderAttribute( svgTagID, 'class', svgLib.displayPrefix || 'rf-solar' );
			const svgTag = '<' + tag + ' ' + view.getRenderAttributeString( svgTagID ) + '>' + svg + '</' + tag + '>';

			return 'object' === returnType ? { rendered: true, value: svgTag } : svgTag;
		}

		const iconSettings = this.getIconLibrarySettings( iconType );
		if ( iconSettings && ! Object.prototype.hasOwnProperty.call( iconSettings, 'isCustom' ) ) {
			this.enqueueIconFonts( iconType );
			if ( 'panel' === returnType ) {
				return '<' + tag + ' class="' + iconValue + '"></' + tag + '>';
			}
			const tagUniqueID = tag + refractionCommon.helpers.getUniqueId();
			view.addRenderAttribute( tagUniqueID, attributes );
			view.addRenderAttribute( tagUniqueID, 'class', iconValue );
			const htmlTag = '<' + tag + ' ' + view.getRenderAttributeString( tagUniqueID ) + '></' + tag + '>';
			if ( 'object' === returnType ) {
				return {
					rendered: true,
					value: htmlTag,
				};
			}
			return htmlTag;
		}
		refraction.channels.editor.trigger( 'Icon:insertion', iconType, iconValue, attributes, tag, view );
		if ( 'object' === returnType ) {
			return {
				rendered: false,
			};
		}
	},

	isIconMigrated( settings, controlName ) {
		return settings.__fa4_migrated && settings.__fa4_migrated[ controlName ];
	},

	fetchFa4ToFa5Mapping() {
		const storageKey = 'fa4Tofa5Mapping';
		let mapping = refractionCommon.storage.get( storageKey );
		if ( ! mapping ) {
			jQuery.getJSON( refraction.config.fa4_to_fa5_mapping_url, ( data ) => {
				mapping = data;
				refractionCommon.storage.set( storageKey, data );
			} );
		}
		return mapping;
	},

	mapFa4ToFa5( fa4Value ) {
		const mapping = this.fetchFa4ToFa5Mapping();
		if ( mapping[ fa4Value ] ) {
			return mapping[ fa4Value ];
		}
		// Every thing else is converted to solid
		return {
			value: 'fas' + fa4Value.replace( 'fa ', ' ' ),
			library: 'fa-solid',
		};
	},

	// The target parameter = 'editor'/'preview'. Defaults to 'preview' for backwards compatibility.
	enqueueFont( font, target = 'preview' ) {
		if ( $e.devTools ) {
			$e.devTools.log.info( `enqueueFont font: '${ font }', target: '${ target }'` );
		}

		if ( -1 !== this._enqueuedFonts[ target ].indexOf( font ) ) {
			return;
		}

		const fontType = refraction.config.controls.font.options[ font ],
			subsets = {
				ru_RU: 'cyrillic',
				uk: 'cyrillic',
				bg_BG: 'cyrillic',
				vi: 'vietnamese',
				el: 'greek',
				he_IL: 'hebrew',
			};

		const enqueueOptions = {};

		let fontUrl;

		switch ( fontType ) {
			case 'googlefonts':
				fontUrl = 'https://fonts.googleapis.com/css?family=' + font + ':100,100italic,200,200italic,300,300italic,400,400italic,500,500italic,600,600italic,700,700italic,800,800italic,900,900italic';

				if ( subsets[ refraction.config.locale ] ) {
					fontUrl += '&subset=' + subsets[ refraction.config.locale ];
				}

				enqueueOptions.crossOrigin = true;

				if ( 'preview' === target ) {
					refractionCommon.ajax.addRequest( 'enqueue_google_fonts', {
						data: { font_name: font },
						unique_id: 'enqueue_google_fonts_' + font,
					}, true );
				}

				break;

			case 'earlyaccess': {
				const fontLowerString = font.replace( /\s+/g, '' ).toLowerCase();
				fontUrl = 'https://fonts.googleapis.com/earlyaccess/' + fontLowerString + '.css';

				enqueueOptions.crossOrigin = true;
				break;
			}
		}

		if ( ! _.isEmpty( fontUrl ) ) {
			if ( 'editor' === target ) {
				// TODO: Find better solution, temporary fix, covering issue: 'fonts does not rendered in global styles'.
				this.enqueueCSS( fontUrl, refractionCommon.elements.$document );
			} else {
				this.enqueueCSS( fontUrl, refraction.$previewContents, enqueueOptions );
			}
		}

		this._enqueuedFonts[ target ].push( font );

		refraction.channels.editor.trigger( 'font:insertion', fontType, font );
	},

	resetEnqueuedFontsCache() {
		this._enqueuedFonts = {
			editor: [],
			preview: [],
		};
		this._enqueuedIconFonts = [];
	},

	getElementChildType( elementType, container ) {
		if ( ! container ) {
			container = this.elementsHierarchy;
		}

		if ( undefined !== container[ elementType ] ) {
			if ( jQuery.isPlainObject( container[ elementType ] ) ) {
				return Object.keys( container[ elementType ] );
			}

			return null;
		}

		let result = null;

		jQuery.each( container, ( index, type ) => {
			if ( ! jQuery.isPlainObject( type ) ) {
				return;
			}

			const childType = this.getElementChildType( elementType, type );

			if ( childType ) {
				result = childType;
				return false;
			}
		} );

		return result;
	},

	/**
	 * @deprecated since 3.0.0, use `refractionCommon.helpers.getUniqueId()` instead.
	 */
	getUniqueID() {
		refractionDevTools.deprecation.deprecated( 'refraction.helpers.getUniqueID()', '3.0.0', 'refractionCommon.helpers.getUniqueId()' );

		return refractionCommon.helpers.getUniqueId();
	},

	getSocialNetworkNameFromIcon( iconsControl, fallbackControl, toUpperCase = false, migrated = null, withIcon = false ) {
		let social = '',
			icon = '';
		if ( fallbackControl && ! migrated ) {
			social = fallbackControl.replace( 'fa fa-', '' );
			icon = '<i class="' + fallbackControl + '"></i>';
		} else if ( iconsControl.value && 'svg' !== iconsControl.library ) {
			social = iconsControl.value.split( ' ' )[ 1 ];
			if ( ! social ) {
				social = '';
			} else {
				social = social.replace( 'fa-', '' );
			}
			icon = this.renderIcon( null, iconsControl, {}, 'i', 'panel' );
		} else {
			icon = this.renderIcon( null, iconsControl, {}, 'i', 'panel' );
		}
		if ( '' !== social && toUpperCase ) {
			social = social.split( '-' ).join( ' ' );
			social = social.replace( /\b\w/g, ( letter ) => letter.toUpperCase() );
		}
		social = refraction.hooks.applyFilters( 'refraction/social_icons/network_name', social, iconsControl, fallbackControl, toUpperCase, withIcon );
		if ( withIcon ) {
			social = icon + ' ' + social;
		}
		return social;
	},

	getSimpleDialog( id, title, message, confirmString, onConfirm ) {
		return refractionCommon.dialogsManager.createWidget( 'confirm', {
			id,
			headerMessage: title,
			message,
			position: {
				my: 'center center',
				at: 'center center',
			},
			strings: {
				confirm: confirmString,
				cancel: __( 'Cancel', 'refraction' ),
			},
			onConfirm,
		} );
	},

	maybeDisableWidget( givenWidgetType = null ) {
		if ( ! refraction.config.icons_update_needed ) {
			return false;
		}

		const elementView = refraction.channels.panelElements.request( 'element:selected' ),
			widgetType = givenWidgetType || elementView.model.get( 'widgetType' ),
			widgetData = refraction.widgetsCache[ widgetType ],
			hasControlOfType = ( controls, type ) => {
				let has = false;
				jQuery.each( controls, ( controlName, controlData ) => {
					if ( type === controlData.type ) {
						has = true;
						return false;
					}
					if ( controlData.is_repeater ) {
						has = hasControlOfType( controlData.fields, type );
						if ( has ) {
							return false;
						}
					}
				} );
				return has;
			};

		if ( widgetData ) {
			const hasIconsControl = hasControlOfType( widgetData.controls, 'icons' );
			if ( hasIconsControl ) {
				const onConfirm = () => {
					window.location.href = refraction.config.tools_page_link +
						'&redirect_to_document=' + refraction.documents.getCurrent()?.id +
						'&_wpnonce=' + refraction.config.tools_page_nonce +
						'#tab-fontawesome4_migration';
				};
				refraction.helpers.getSimpleDialog(
					'refraction-enable-fa5-dialog',
					__( 'Refraction\'s New Icon Library', 'refraction' ),
					__( 'Refraction v2.6 includes an upgrade from Font Awesome 4 to 5. In order to continue using icons, be sure to click "Update".', 'refraction' ) + ' <a href="https://github.com/kohid/refraction#readme" target="_blank">' + __( 'Learn More', 'refraction' ) + '</a>',
					__( 'Update', 'refraction' ),
					onConfirm,
				).show();
				return true;
			}
		}
		return false;
	},

	/**
	 * @param {string} string
	 * @param {string} replaces
	 * @deprecated since 2.0.0, use native JS `.replace()` method.
	 */
	stringReplaceAll( string, replaces ) {
		refractionDevTools.deprecation.deprecated( 'refraction.helpers.stringReplaceAll()', '2.0.0', 'Use native JS `.replace()` method.' );

		var re = new RegExp( Object.keys( replaces ).join( '|' ), 'gi' );

		return string.replace( re, function( matched ) {
			return replaces[ matched ];
		} );
	},

	isActiveControl( controlModel, values, controls ) {
		// Settings that belong to one kind of document only, such as a header's containers.
		const documents = controlModel.only_in_documents || controlModel.get?.( 'only_in_documents' );

		if ( documents && ! documents.includes( refraction.config.document?.type ) ) {
			return false;
		}

		const condition = controlModel.condition || controlModel.get?.( 'condition' );
		const conditions = controlModel.conditions || controlModel.get?.( 'conditions' );

		// Each 'condition' entry is converted to the 'conditions' format and checked, until one does not hold.
		const holds = Object.entries( condition || {} ).every( ( [ name, value ] ) => refraction.conditions.check( {
			terms: [ refraction.conditions.convertConditionToConditions( name, value, controlModel, values, controls ) ],
		}, values, controls ) );

		return holds && ( ! conditions || refraction.conditions.check( conditions, values, controls ) );
	},

	/**
	 * @param {Object} object - An object to clone.
	 * @deprecated since 2.3.0, use `refractionCommon.helpers.cloneObject()` instead.
	 */
	cloneObject( object ) {
		refractionDevTools.deprecation.deprecated( 'refraction.helpers.cloneObject( object )', '2.3.0', 'refractionCommon.helpers.cloneObject( object )' );

		return refractionCommon.helpers.cloneObject( object );
	},

	disableElementEvents( $element ) {
		$element.each( function() {
			const currentPointerEvents = this.style.pointerEvents;

			if ( 'none' === currentPointerEvents ) {
				return;
			}

			jQuery( this )
				.data( 'backup-pointer-events', currentPointerEvents )
				.css( 'pointer-events', 'none' );
		} );
	},

	enableElementEvents( $element ) {
		$element.each( function() {
			const $this = jQuery( this ),
				backupPointerEvents = $this.data( 'backup-pointer-events' );

			if ( undefined === backupPointerEvents ) {
				return;
			}

			$this
				.removeData( 'backup-pointer-events' )
				.css( 'pointer-events', backupPointerEvents );
		} );
	},

	/**
	 * @param {*} $element
	 * @deprecated since 2.8.0, use `new ColorPicker( { picker: { el: $element } } )` instead.
	 */
	wpColorPicker( $element ) {
		refractionDevTools.deprecation.deprecated( 'refraction.helpers.wpColorPicker( $element )', '2.8.0', 'new ColorPicker( { picker: { el: $element } } )' );

		return new ColorPicker( { picker: { el: $element } } );
	},

	isInViewport( element, html ) {
		const rect = element.getBoundingClientRect();
		html = html || document.documentElement;
		return (
			rect.top >= 0 &&
			rect.left >= 0 &&
			rect.bottom <= ( window.innerHeight || html.clientHeight ) &&
			rect.right <= ( window.innerWidth || html.clientWidth )
		);
	},

	/**
	 * A nested widget's own slide or item (a container in Showcase Wheel, a carousel, tabs...) and its row in the
	 * widget's list: { owner, name, index, item, titleKey, container }, or null for any other element (0.138.0).
	 *
	 * @param {string} id The container's id.
	 */
	getNestedItem( id ) {
		let container = null;

		try {
			container = refraction.getContainer( id );
		} catch ( e ) {
			return null;
		}

		const owner = container?.parent;
		const config = owner && 'widget' === owner.model?.get( 'elType' ) ? refraction.widgetsCache?.[ owner.model.get( 'widgetType' ) ] : null;

		if ( ! config?.support_nesting || ! owner.repeaters ) {
			return null;
		}

		const titleKey = config.defaults?.repeater_title_setting;
		const name = Object.keys( owner.repeaters ).find( ( key ) => 'nested-elements-repeater' === owner.settings.controls?.[ key ]?.type );
		const index = owner.children.indexOf( container );
		const item = name && index > -1 ? owner.repeaters[ name ].children[ index ] : null;

		return item && titleKey ? { owner, name, index, item, titleKey, container } : null;
	},

	/**
	 * The widget's default item name ("Slide #%d") as a test for "is still a default name", and as a maker of the
	 * name for a place (1-based). Null when the widget has none.
	 *
	 * @param {Object} owner The nested widget's container.
	 */
	nestedDefaultTitle( owner ) {
		const format = refraction.widgetsCache?.[ owner.model.get( 'widgetType' ) ]?.defaults?.elements_title;

		if ( ! format || ! /%[ds]/.test( format ) ) {
			return null;
		}

		const pattern = new RegExp( '^' + format.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ).replace( /%[ds]/, '\\d+' ) + '$' );

		return {
			test: ( title ) => pattern.test( String( title || '' ).trim() ),
			at: ( place ) => format.replace( /%[ds]/, place ),
		};
	},

	/**
	 * Items still named by default ("Slide #4") take the number of their place after slides are added, moved,
	 * duplicated or removed (0.138.0), in the widget's list and on their containers; names given by hand stay.
	 *
	 * @param {Object} owner The nested widget's container.
	 */
	renumberNestedTitles( owner ) {
		const names = this.nestedDefaultTitle( owner );
		const first = owner?.children?.[ 0 ] && this.getNestedItem( owner.children[ 0 ].id );

		if ( ! names || ! first ) {
			return;
		}

		let changed = false;
		let place = 0;

		// Numbered among the rows still named by default (a heading or footer row, or one named by hand, has no number).
		owner.repeaters[ first.name ].children.forEach( ( row, index ) => {
			if ( ! names.test( row.settings.get( first.titleKey ) ) ) {
				return;
			}

			const name = names.at( ++place );
			const child = owner.children[ index ];

			if ( names.test( row.settings.get( first.titleKey ) ) && name !== row.settings.get( first.titleKey ) ) {
				row.settings.set( first.titleKey, name );
				changed = true;
			}

			if ( child && names.test( child.settings.get( '_title' ) ) && name !== child.settings.get( '_title' ) ) {
				child.settings.set( '_title', name );
				changed = true;
			}
		} );

		if ( changed ) {
			$e.internal( 'document/save/set-is-modified', { status: true } );
		}
	},

	scrollToView( $element, timeout, $parent ) {
		if ( undefined === timeout ) {
			timeout = 500;
		}

		let $scrolled = $parent;
		const $refractionFrontendWindow = refractionFrontend.elements.$window;

		if ( ! $parent ) {
			$parent = $refractionFrontendWindow;

			$scrolled = refraction.$previewContents.find( 'html, body' );
		}

		setTimeout( function() {
			// Sometimes element removed during the timeout.
			if ( ! $element[ 0 ]?.isConnected ) {
				return;
			}

			const parentHeight = $parent.height(),
				parentScrollTop = $parent.scrollTop(),
				elementTop = $parent === $refractionFrontendWindow ? $element.offset().top : $element[ 0 ].offsetTop,
				topToCheck = elementTop - parentScrollTop;

			if ( topToCheck > 0 && topToCheck < parentHeight ) {
				return;
			}

			const scrolling = elementTop - ( parentHeight / 2 );

			$scrolled.stop( true ).animate( { scrollTop: scrolling }, 1000 );
		}, timeout );
	},

	getElementInlineStyle( $element, properties ) {
		const style = {},
			elementStyle = $element[ 0 ].style;

		properties.forEach( ( property ) => {
			style[ property ] = undefined !== elementStyle[ property ] ? elementStyle[ property ] : '';
		} );

		return style;
	},

	cssWithBackup( $element, backupState, rules ) {
		const cssBackup = this.getElementInlineStyle( $element, Object.keys( rules ) );

		$element
			.data( 'css-backup-' + backupState, cssBackup )
			.css( rules );
	},

	recoverCSSBackup( $element, backupState ) {
		const backupKey = 'css-backup-' + backupState;

		$element.css( $element.data( backupKey ) );

		$element.removeData( backupKey );
	},

	elementSizeToUnit( $element, size, unit ) {
		const window = refractionFrontend.elements.window;

		switch ( unit ) {
			case '%':
				size = ( size / ( $element.offsetParent().width() / 100 ) );
				break;
			case 'vw':
				size = ( size / ( window.innerWidth / 100 ) );
				break;
			case 'vh':
				size = ( size / ( window.innerHeight / 100 ) );
		}

		return Math.round( size * 1000 ) / 1000;
	},

	compareVersions( versionA, versionB, operator ) {
		const prepareVersion = ( version ) => {
			version = version + '';

			return version.replace( /[^\d.]+/, '.-1.' );
		};

		versionA = prepareVersion( versionA );
		versionB = prepareVersion( versionB );

		if ( versionA === versionB ) {
			return ! operator || /^={2,3}$/.test( operator );
		}

		const versionAParts = versionA.split( '.' ).map( Number ),
			versionBParts = versionB.split( '.' ).map( Number ),
			longestVersionParts = Math.max( versionAParts.length, versionBParts.length );

		for ( let i = 0; i < longestVersionParts; i++ ) {
			const valueA = versionAParts[ i ] || 0,
				valueB = versionBParts[ i ] || 0;

			if ( valueA !== valueB ) {
				return refraction.conditions.compare( valueA, valueB, operator );
			}
		}
	},

	getModelLabel( model ) {
		let result;

		if ( ! ( model instanceof Backbone.Model ) ) {
			model = new Backbone.Model( model );
		}

		if ( model.get( 'labelSuffix' ) ) {
			result = model.get( 'title' ) + ' ' + model.get( 'labelSuffix' );
		} else if ( 'global' === model.get( 'widgetType' ) ) {
			if ( model.getTitle ) {
				result = model.getTitle();
			}
		}

		if ( ! result ) {
			result = refraction.getElementData( model ).title;
		}

		return result;
	},

	hasPro() {
		return !! window.refractionPro;
	},

	hasProAndNotConnected() {
		return refraction.helpers.hasPro() && refractionProEditorConfig.urls.connect;
	},

	/**
	 * Function validateHTMLTag().
	 *
	 * Validate an HTML tag against a safe allowed list.
	 *
	 * @param {string} tag
	 *
	 * @return {string} the tag, if it is valid, otherwise, 'div'
	 */
	validateHTMLTag( tag ) {
		const allowedTags = getAllowedHTMLWrapperTags();

		return allowedTags.includes( tag?.toLowerCase() ) ? tag : 'div';
	},

	convertSizeToFrString( size ) {
		if ( 'number' !== typeof size || size <= 0 ) {
			return size;
		}

		const frString = Array.from( { length: size }, () => '1fr' ).join( ' ' );
		return frString;
	},

	sanitize( value, options ) {
		return DOMPurify.sanitize( value, options );
	},

	sanitizeUrl( url ) {
		const isValidUrl = !! url ? DOMPurify.isValidAttribute( 'a', 'href', url ) : false;

		if ( ! isValidUrl ) {
			return '';
		}

		try {
			return encodeURI( url );
		} catch ( e ) {
			return '';
		}
	},

	/**
	 * @param {HTMLElement} element - The referenced element whose children are searched.
	 * @return {HTMLAnchorElement | null} The closest anchor child element, or null if none is found.
	 */
	findChildWithAnchor( element ) {
		return element?.querySelector( 'a' ) || null;
	},

	/**
	 * @param {HTMLElement} element - The referenced element whose parents are searched.
	 * @return {HTMLAnchorElement | null} The closest anchor parent element, or null if none is found.
	 */
	findParentWithAnchor( element ) {
		return element?.closest( 'a' ) || null;
	},

	getAtomicElementTypes() {
		const { elements } = refraction.config;

		return Object.keys( elements )
			.filter( ( elementKey ) => Object.keys( elements[ elementKey ] )
				.some( ( key ) => key.includes( 'atom' ) ) );
	},

	isElementAtomic( elementId ) {
		const { type: elType = null } = refraction.getContainer( elementId ) || {};

		return this.getAtomicElementTypes().includes( elType );
	},

	getWidgetCache( model ) {
		const isModel = model && 'function' === typeof model.get;
		const elType = isModel ? model.get( 'elType' ) : model?.elType;
		const widgetType = isModel ? model.get( 'widgetType' ) : model?.widgetType;
		const elementType = 'widget' === elType ? widgetType : elType;

		return refraction.widgetsCache[ elementType ];
	},

	isAtomicWidget( model ) {
		const widgetCache = this.getWidgetCache( model );

		return !! widgetCache?.atomic_props_schema;
	},

	getAtomicWidgetBaseStyles( model ) {
		if ( ! this.isAtomicWidget( model ) ) {
			return;
		}

		const widgetCache = this.getWidgetCache( model );

		return widgetCache.base_styles;
	},
};
