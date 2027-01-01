import { groupsOf, isSplit, openSections, tallGroups } from './section-size';

var ControlsStack = refractionModules.editor.views.ControlsStack,
	EditorView;

// The group shown in each long section (per element type and section), for as long as the editor is open.
const shownGroups = new Map();

// The small sections that are always open, per element type (getOpenSections()).
const openByType = new Map();

EditorView = ControlsStack.extend( {
	template: Marionette.TemplateCache.get( '#tmpl-editor-content' ),

	id: 'refraction-panel-page-editor',

	childViewContainer: '#refraction-controls',

	childViewOptions() {
		return {
			element: this.getOption( 'editedElementView' ),
			container: this.getOption( 'editedElementView' ).getContainer(),
			// TODO: elementSettingsModel is deprecated since 2.8.0.
			elementSettingsModel: this.model.get( 'settings' ),

			elementEditSettings: this.model.get( 'editSettings' ),
		};
	},

	getNamespaceArray() {
		var eventNamespace = refractionModules.editor.views.ControlsStack.prototype.getNamespaceArray();

		const model = this.getOption( 'editedElementView' ).getEditModel(),
			currentElementType = model.get( 'elType' );

		// Element Type: section / column / widget.
		eventNamespace.push( currentElementType );

		if ( 'widget' === currentElementType ) {
			// Widget Type: heading / button and etc.
			eventNamespace.push( model.get( 'widgetType' ) );
		}

		return eventNamespace;
	},

	initialize() {
		ControlsStack.prototype.initialize.apply( this, arguments );

		this.listenTo( this.model.get( 'settings' ), 'change', this.onSettingsChangeForConditions );

		const editSettings = this.model.get( 'editSettings' );

		if ( editSettings ) {
			const panelSettings = editSettings.get( 'panel' );

			if ( panelSettings ) {
				this.activeTab = panelSettings.activeTab;

				this.activeSection = panelSettings.activeSection;
			}
		}
	},

	activateSection() {
		ControlsStack.prototype.activateSection.apply( this, arguments );

		this.model.get( 'editSettings' ).set( 'panel', {
			activeTab: this.activeTab,
			activeSection: this.activeSection,
		} );

		return this;
	},

	openActiveSection() {
		ControlsStack.prototype.openActiveSection.apply( this, arguments );

		this.children.each( ( view ) => {
			if ( 'section' === view.model.get( 'type' ) && this.isOpenSection( view.model.get( 'name' ) ) ) {
				view.$el.addClass( 'e-open rf-section-small' );
			}
		} );

		refraction.channels.editor.trigger( 'section:activated', this.activeSection, this );
	},

	onRenderCollection() {
		ControlsStack.prototype.onRenderCollection.apply( this, arguments );

		this.groupSection();
		this.renderDeviceStrip();
		this.markDeviceControls();
	},

	/**
	 * Which screen size the settings being changed are for (0.131.0): a strip under the tabs names the view chosen in
	 * the top bar (its width and name), says what a change there does, and on a smaller view offers the way back to
	 * Desktop. The strip takes the accent colour on any view but Desktop.
	 */
	renderDeviceStrip() {
		const device = refraction.channels.deviceMode.request( 'currentMode' ) || 'desktop',
			breakpoint = refraction.config.responsive.activeBreakpoints[ device ],
			icon = refraction.config.responsive.icons_map?.[ device ] || 'rficon-device-desktop',
			isDesktop = 'desktop' === device,
			width = isDesktop || ! breakpoint || 'widescreen' === device ? '' : breakpoint.value + 'px',
			name = isDesktop ? __( 'Desktop', 'refraction' ) : breakpoint?.label || device;

		this.$el.children( '.rf-device-strip' ).remove();

		const $strip = jQuery( '<div>', { class: 'rf-device-strip' + ( isDesktop ? '' : ' is-device' ), 'data-device': device, role: 'status' } );
		const $head = jQuery( '<div>', { class: 'rf-device-strip__head' } ).append(
			jQuery( '<i>', { class: icon + ' rf-device-strip__icon', 'aria-hidden': 'true' } ),
			jQuery( '<span>', { class: 'rf-device-strip__view', text: width || name } ),
			width ? jQuery( '<span>', { class: 'rf-device-strip__name', text: name } ) : null,
		);

		if ( ! isDesktop ) {
			jQuery( '<button>', { type: 'button', class: 'rf-device-strip__back', text: __( 'Desktop', 'refraction' ) } )
				.attr( 'aria-label', __( 'Back to Desktop', 'refraction' ) )
				.on( 'click', () => refraction.changeDeviceMode( 'desktop' ) )
				.appendTo( $head );
		}

		// Translators: %s: A screen width, for example 430px.
		const deviceNote = __( 'Settings marked with the device icon change at %s and smaller screens only. Empty ones use the next larger view\'s value, shown in grey.', 'refraction' ),
			note = isDesktop ? __( 'Changes here show on every screen size that has no value of its own.', 'refraction' ) : wp.i18n.sprintf( deviceNote, width || name );

		$strip.append( $head, jQuery( '<p>', { class: 'rf-device-strip__note', text: note } ) );

		const $nav = this.$el.children( '.refraction-panel-navigation' );

		if ( $nav.length ) {
			$nav.after( $strip );
		} else {
			this.$el.prepend( $strip );
		}
	},

	/**
	 * Marks the settings of the view being edited: a per-screen setting that has its own value on this view (not
	 * inherited from a larger one) gets a dot by its device icon, and a popover row (Typography, Rotate, Scale,
	 * Shadow...) whose settings are per screen gets the view's device icon, with the dot when any of them is set here.
	 */
	markDeviceControls() {
		if ( this.isDestroyed || ! this.isRendered ) {
			return;
		}

		const device = refraction.channels.deviceMode.request( 'currentMode' ) || 'desktop',
			isDesktop = 'desktop' === device,
			settings = this.model.get( 'settings' ),
			icon = refraction.config.responsive.icons_map?.[ device ] || 'rficon-device-desktop',
			models = this.collection.models,
			copyOf = ( model ) => {
				const responsive = model.get( 'responsive' );

				return responsive ? responsive.max || responsive.min || 'desktop' : '';
			},
			hasOwn = ( model ) => ! isDesktop && device === copyOf( model ) && this.hasValue( settings.get( model.get( 'name' ) ) );

		this.children.each( ( view ) => {
			const model = view.model;

			if ( copyOf( model ) ) {
				view.$el.toggleClass( 'rf-own-value', hasOwn( model ) );

				return;
			}

			if ( 'popover_toggle' !== model.get( 'type' ) ) {
				return;
			}

			const inside = [];

			for ( let i = models.indexOf( model ) + 1; i < models.length; i++ ) {
				inside.push( models[ i ] );

				if ( models[ i ].get( 'popover' )?.end ) {
					break;
				}
			}

			const perDevice = inside.some( ( m ) => copyOf( m ) ),
				$title = view.$el.find( '.refraction-control-title' ).first();

			$title.find( '.rf-device-mark' ).remove();
			view.$el.toggleClass( 'rf-own-value', perDevice && inside.some( hasOwn ) );

			if ( perDevice ) {
				$title.append( jQuery( '<i>', { class: icon + ' rf-device-mark', 'aria-hidden': 'true', title: __( 'Set per screen size', 'refraction' ) } ) );
			}
		} );
	},

	/**
	 * A setting differs from its default (or uses a Site Settings global): counted on its group's header.
	 *
	 * @param {Backbone.Model} model    The control.
	 * @param {Backbone.Model} settings The element's settings.
	 * @return {boolean} Whether it is changed.
	 */
	isChangedControl( model, settings ) {
		const name = model.get( 'name' );

		if ( ! name || [ 'heading', 'raw_html', 'divider', 'button', 'notice', 'alert', 'deprecated_notice', 'tabs', 'tab', 'section', 'hidden' ].includes( model.get( 'type' ) ) ) {
			return false;
		}

		const globals = settings.get( '__globals__' ),
			plainGlobals = globals && globals.toJSON ? globals.toJSON() : globals;

		if ( plainGlobals && plainGlobals[ name ] ) {
			return true;
		}

		const canon = ( value ) => {
			const plain = value && value.toJSON ? value.toJSON() : value;

			if ( ! this.hasValue( plain ) ) {
				return '';
			}

			if ( plain && 'object' === typeof plain && ! Array.isArray( plain ) ) {
				const keep = {};

				Object.keys( plain ).sort().forEach( ( k ) => {
					if ( 'isLinked' !== k && '' !== plain[ k ] && null !== plain[ k ] ) {
						keep[ k ] = String( plain[ k ] );
					}
				} );

				return JSON.stringify( keep );
			}

			return JSON.stringify( Array.isArray( plain ) ? plain.length : String( plain ) );
		};

		return canon( settings.get( name ) ) !== canon( model.get( 'default' ) );
	},

	hasValue( value ) {
		const plain = value && value.toJSON ? value.toJSON() : value;

		if ( plain && 'object' === typeof plain ) {
			return Object.entries( plain ).some( ( [ key, part ] ) => ! [ 'unit', 'isLinked', 'sizes' ].includes( key ) && '' !== part && null !== part && undefined !== part && ! ( Array.isArray( part ) && ! part.length ) );
		}

		return '' !== plain && null !== plain && undefined !== plain;
	},

	// The controls of a section, in order, as plain objects.
	controlsOf( section ) {
		return this.collection.filter( ( model ) => section === model.get( 'section' ) && 'section' !== model.get( 'type' ) ).map( ( model ) => model.attributes );
	},

	// Whether a control's conditions hold with these values.
	isShownWith( values ) {
		const all = this.model.get( 'settings' ).controls;

		return ( control ) => refraction.helpers.isActiveControl( new Backbone.Model( control ), values, all );
	},

	/**
	 * The small sections of each tab, which are always open (section-size.js): the same for every element of a type.
	 *
	 * @return {Object} Per tab, their names.
	 */
	getOpenSections() {
		const element = this.getOption( 'editedElementView' ).getEditModel(),
			type = element.get( 'widgetType' ) || element.get( 'elType' );

		if ( openByType.has( type ) ) {
			return openByType.get( type );
		}

		const isShown = this.isShownWith( _.mapObject( this.model.get( 'settings' ).controls, ( control ) => control.default ?? '' ) ),
			rowsOf = ( controls, shown ) => groupsOf( controls, shown ).reduce( ( sum, group ) => sum + group.rows, 0 ),
			perTab = {};

		if ( 'widget' === element.get( 'elType' ) ) {
			this.collection.filter( ( model ) => 'section' === model.get( 'type' ) && 'advanced' !== model.get( 'tab' ) && isShown( model.attributes ) ).forEach( ( model ) => {
				const inside = this.controlsOf( model.get( 'name' ) );

				perTab[ model.get( 'tab' ) ] = perTab[ model.get( 'tab' ) ] || [];
				perTab[ model.get( 'tab' ) ].push( { name: model.get( 'name' ), rows: rowsOf( inside, isShown ), grown: rowsOf( inside, () => true ) } );
			} );
		}

		const open = _.mapObject( perTab, openSections );

		openByType.set( type, open );

		return open;
	},

	/**
	 * Which groups of a section open and close: decided when a group first shows, and kept while the section stays
	 * open, so choosing something that adds settings to a small group does not fold it away.
	 *
	 * @param {string} section
	 * @param {Object} groups  Its groups (getGroupsOf()).
	 * @return {Map<string, boolean>} Per group (its heading's name, '' for the first), whether it opens and closes.
	 */
	getGroupKinds( section, groups ) {
		this.groupKinds = this.groupKinds || {};

		const kinds = this.groupKinds[ section ] = this.groupKinds[ section ] || new Map(),
			added = groups.filter( ( group ) => ! kinds.has( group.name ) );

		if ( added.length ) {
			// A section registered with 'groups' => false stays one plain list.
			const tall = false === this.getControlModel( section ).get( 'groups' ) ? [] : tallGroups( this.controlsOf( section ), this.isShownWith( this.model.get( 'settings' ).attributes ) );

			added.forEach( ( group ) => kinds.set( group.name, tall.includes( group.name ) ) );
		}

		return kinds;
	},

	/**
	 * @param {string} name
	 * @return {boolean} Whether this section is small and always open.
	 */
	isOpenSection( name ) {
		return !! this.getOpenSections()[ this.activeTab ]?.includes( name );
	},

	// The sections whose settings are in the panel now: the one opened, and the small ones.
	shownSections() {
		return this.collection.filter( ( model ) => 'section' === model.get( 'type' ) && this.activeTab === model.get( 'tab' ) )
			.map( ( model ) => model.get( 'name' ) )
			.filter( ( name ) => name === this.activeSection || this.isOpenSection( name ) );
	},

	// A small section has nothing to open or close.
	onChildviewControlSectionClicked( childView ) {
		if ( ! this.isOpenSection( childView.model.get( 'name' ) ) ) {
			// Opened again, its groups are counted again.
			delete this.groupKinds?.[ childView.model.get( 'name' ) ];

			ControlsStack.prototype.onChildviewControlSectionClicked.apply( this, arguments );
		}
	},

	/**
	 * The headings of a section ("Icon", "Duotone") split it into groups. A small group is shown as it is, under its
	 * heading; only the tall groups of a long section open and close (0.204.0: before, every group of a long section
	 * did, two settings or thirty). A tall group is a framed box with an arrow and an "N set" count of its changed
	 * settings, one open at a time. Headings inside inner tabs or popovers do not split.
	 */
	groupSection() {
		const $container = this.$childViewContainer || this.$el;

		$container.find( '.rf-section-groups' ).remove();
		$container.find( '.rf-group-off, .rf-group-heading, .rf-group-in, .rf-group-title' ).removeClass( 'rf-group-off rf-group-heading rf-group-in rf-group-end rf-group-title rf-group-first' );

		this.shownSections().forEach( ( section ) => this.groupOneSection( section ) );

		refraction.getPanelView().updateScrollbar();
	},

	getGroupsOf( section ) {
		const groups = [ { name: '', label: __( 'General', 'refraction' ), views: [] } ];

		this.collection
			.filter( ( model ) => section === model.get( 'section' ) && 'section' !== model.get( 'type' ) )
			.map( ( model ) => this.children.findByModelCid( model.cid ) )
			.filter( ( view ) => view && ! view.$el.closest( '.refraction-controls-popover' ).length )
			.forEach( ( view ) => {
				if ( isSplit( view.model.attributes ) ) {
					groups.push( {
						name: view.model.get( 'name' ),
						label: jQuery( '<div>' ).html( view.model.get( 'label' ) || '' ).text().trim() || __( 'More', 'refraction' ),
						views: [ view ],
						heading: view,
					} );
				} else {
					groups[ groups.length - 1 ].views.push( view );
				}
			} );

		return groups.filter( ( group ) => group.views.some( ( view ) => view !== group.heading ) );
	},

	// Per element type and section: the group open in it, '-' for none.
	getGroupKey( section ) {
		return this.getNamespaceArray().join( ':' ) + '|' + section;
	},

	groupOneSection( section ) {
		const groups = this.getGroupsOf( section ),
			kinds = this.getGroupKinds( section, groups ),
			key = this.getGroupKey( section ),
			// To begin with a tall first group is open: the section was opened to see its settings.
			active = shownGroups.has( key ) ? shownGroups.get( key ) : groups[ 0 ]?.name ?? '-',
			settings = this.model.get( 'settings' );

		groups.forEach( ( group, index ) => {
			if ( ! kinds.get( group.name ) ) {
				group.heading?.$el.addClass( 'rf-group-title' ).toggleClass( 'rf-group-first', 0 === index );

				return;
			}

			const open = group.name === active,
				inside = group.views.filter( ( view ) => view !== group.heading ),
				changed = inside.filter( ( view ) => this.isChangedControl( view.model, settings ) ).length,
				$head = jQuery( '<div>', { class: 'rf-section-groups rf-grp rf-acc' + ( open ? ' is-open' : '' ) } ),
				$button = jQuery( '<button>', { type: 'button', class: 'rf-section-groups__tab rf-grp__head rf-acc__head', 'aria-expanded': open ? 'true' : 'false' } );

			$button
				.toggleClass( 'is-active', open )
				.append(
					jQuery( '<i>', { class: 'rf-grp__caret', 'aria-hidden': 'true' } ),
					jQuery( '<span>', { class: 'rf-grp__label', text: group.label } ),
				)
				.on( 'click', () => {
					shownGroups.set( key, open ? '-' : group.name );
					this.groupSection();

					if ( ! open ) {
						// The group just opened stays where it was clicked, its settings under it.
						this.$el.find( '.rf-grp.is-open' ).last()[ 0 ]?.scrollIntoView( { block: 'nearest' } );
					}
				} );

			if ( changed ) {
				$button.append( jQuery( '<span>', {
					class: 'rf-grp__count',
					text: wp.i18n.sprintf( /* Translators: %d: number of settings. */ __( '%d set', 'refraction' ), changed ),
					title: wp.i18n.sprintf( /* Translators: %d: number of settings. */ wp.i18n._n( '%d setting changed here', '%d settings changed here', changed, 'refraction' ), changed ),
				} ) );
			}

			$button.appendTo( $head );
			group.views[ 0 ].$el.before( $head );

			group.views.forEach( ( view ) => {
				view.$el.toggleClass( 'rf-group-off', ! open );
				// The header names the group: its heading is not repeated under it.
				view.$el.toggleClass( 'rf-group-heading', view === group.heading );
				// An open group's settings sit inside its frame.
				view.$el.toggleClass( 'rf-group-in', open && view !== group.heading );
				view.$el.removeClass( 'rf-group-end' );
			} );

			if ( open && inside.length ) {
				inside[ inside.length - 1 ].$el.addClass( 'rf-group-end' );
			}
		} );
	},

	/**
	 * Opens the group a setting is in, when it is a tall one ("Find a setting" and the like).
	 *
	 * @param {string} name The setting's name.
	 */
	showGroupOf( name ) {
		const model = this.getControlModel( name ),
			before = this.collection.models.slice( 0, this.collection.indexOf( model ) ).reverse(),
			heading = before.find( ( other ) => other.get( 'section' ) === model.get( 'section' ) && isSplit( other.attributes ) )?.get( 'name' ) || '';

		if ( this.groupKinds?.[ model.get( 'section' ) ]?.get( heading ) ) {
			shownGroups.set( this.getGroupKey( model.get( 'section' ) ), heading );
			this.groupSection();
		}
	},

	/**
	 * Controls hidden by their conditions are not built (a section of typography, shadow and background options built
	 * five times what it showed); syncShownControls() builds them when a change makes them apply. The controls that
	 * open or close a popover are always built, or the popover would not close.
	 *
	 * @param {Backbone.Model} controlModel
	 * @return {boolean} Whether the control is built.
	 */
	filter( controlModel ) {
		const section = controlModel.get( 'section' );

		if ( section && section !== this.activeSection && 'section' !== controlModel.get( 'type' ) && controlModel.get( 'tab' ) === this.activeTab && this.isOpenSection( section ) ) {
			// A small section is always open, as long as it is there at all.
			if ( ! this.isVisibleSectionControl( this.getControlModel( section ) ) || this.isOtherDeviceCopy( controlModel ) ) {
				return false;
			}
		} else if ( ! ControlsStack.prototype.filter.apply( this, arguments ) ) {
			return false;
		}

		const popover = controlModel.get( 'popover' );

		if ( 'section' === controlModel.get( 'type' ) || ( popover && ( popover.start || popover.end ) ) ) {
			return true;
		}

		const settings = this.model.get( 'settings' );

		return refraction.helpers.isActiveControl( controlModel, settings.attributes, settings.controls );
	},

	onSettingsChangeForConditions() {
		if ( ! this.conditionsFrame ) {
			this.conditionsFrame = requestAnimationFrame( () => {
				this.conditionsFrame = 0;
				this.syncShownControls();
				// The groups' "N set" counts follow the change.
				this.groupSection();
				this.markDeviceControls();
			} );
		}
	},

	/**
	 * A change made hidden controls apply: add their views in place. The views already built are left alone (a click
	 * that made the change may still be running code on them, such as a typography toggle with a global font).
	 */
	syncShownControls() {
		if ( this.isDestroyed || ! this.isRendered ) {
			return;
		}

		const ordered = this.collection.filter( ( model ) => this.filter( model ) ),
			added = ordered.filter( ( model ) => ! this.children.findByModelCid( model.cid ) );

		added.forEach( ( model ) => this.insertControl( model, ordered ) );

		// The settings of a small section leave with it.
		this.children.each( ( view ) => {
			const section = view.model.get( 'section' );

			if ( section && 'section' !== view.model.get( 'type' ) && this.isOpenSection( section ) ) {
				view.$el.toggleClass( 'rf-section-off', ! this.isVisibleSectionControl( this.getControlModel( section ) ) );
			}
		} );

		if ( added.length ) {
			// New settings take the group (and tab visibility) of where they stand.
			this.groupSection();
			refraction.getPanelView().updateScrollbar();
		}
	},

	/**
	 * Builds one control's view and puts it where it belongs: before the next built control, else after the previous
	 * one, inside or outside a popover as its place says, closed when it is under an inner tab that is not shown.
	 *
	 * @param {Backbone.Model}   model   The control.
	 * @param {Backbone.Model[]} ordered The controls of the section, in order.
	 */
	insertControl( model, ordered ) {
		const at = ordered.indexOf( model ),
			view = this.addChild( model, this.getChildView( model ), at );

		if ( 'tab' === model.get( 'type' ) ) {
			this.insertTabButton( view, ordered );

			return;
		}

		// A tab's own button ("Normal", "Hover") sits inside its tabs row, not among the controls: never place next to
		// it, or the control lands in that row (0.118.0: Background > Color and Image after choosing Classic).
		const viewOf = ( m ) => m && m !== model && 'tab' !== m.get( 'type' ) && this.children.findByModelCid( m.cid ),
			next = ordered.slice( at + 1 ).map( viewOf ).find( Boolean ),
			prev = ordered.slice( 0, at ).reverse().map( viewOf ).find( Boolean ),
			inPopover = this.isInPopoverRange( model );

		if ( 'tabs' === model.get( 'type' ) ) {
			// As when a section is opened (the inner-tabs behavior): the row holds only its tabs.
			view.$el.find( '.refraction-control-content' ).remove();
		}

		if ( next && ( inPopover || ! next.$el.parent().hasClass( this.classes.popover ) ) ) {
			next.$el.before( view.$el );
		} else if ( next ) {
			next.$el.parent().before( view.$el );
		} else if ( prev ) {
			const $prev = ! inPopover && prev.$el.parent().hasClass( this.classes.popover ) ? prev.$el.parent() : prev.$el;
			$prev.after( view.$el );
		}

		const tab = model.get( 'inner_tab' );

		if ( tab ) {
			const tabView = this.getControlViewByName( tab );

			view.$el.toggleClass( 'e-tab-close', ! tabView || ! tabView.$el.hasClass( 'e-tab-active' ) );
		}
	},

	/**
	 * Puts a tab's button ("Normal", "Hover") in its tabs row, in its turn; the first one there is the open tab
	 * (0.223.1: tabs that appeared after a choice stood among the settings as full-width rows, none of them open).
	 *
	 * @param {Marionette.View}  view    The button.
	 * @param {Backbone.Model[]} ordered The controls of the section, in order.
	 */
	insertTabButton( view, ordered ) {
		const row = this.getControlViewByName( view.model.get( 'tabs_wrapper' ) );

		if ( ! row ) {
			return;
		}

		const inRow = ( m ) => row.el === this.children.findByModelCid( m.cid )?.el.parentElement,
			next = ordered.slice( ordered.indexOf( view.model ) + 1 ).find( inRow );

		if ( next ) {
			this.children.findByModelCid( next.cid ).$el.before( view.$el );
		} else {
			row.$el.append( view.$el );
		}

		if ( ! row.$el.children( '.e-tab-active' ).length ) {
			view.$el.addClass( 'e-tab-active' );
		}
	},

	/**
	 * Whether a control sits between a popover's start and its end (in the order of the controls).
	 *
	 * @param {Backbone.Model} model
	 * @return {boolean} Inside a popover.
	 */
	isInPopoverRange( model ) {
		const all = this.collection.models;

		for ( let i = all.indexOf( model ); i >= 0; i-- ) {
			const popover = all[ i ].get( 'popover' );

			if ( popover?.start ) {
				return true;
			}

			if ( popover?.end && all[ i ] !== model ) {
				return false;
			}
		}

		return false;
	},

	isVisibleSectionControl( sectionControlModel ) {
		return ControlsStack.prototype.isVisibleSectionControl.apply( this, arguments ) && refraction.helpers.isActiveControl( sectionControlModel, this.model.get( 'settings' ).attributes, this.model.get( 'settings' ).controls );
	},

	scrollToEditedElement() {
		refraction.helpers.scrollToView( this.getOption( 'editedElementView' ).$el );
	},

	onDestroy() {
		cancelAnimationFrame( this.conditionsFrame );

		this.model.trigger( 'editor:close' );

		this.triggerMethod( 'editor:destroy' );
	},

	onDeviceModeChange() {
		ControlsStack.prototype.onDeviceModeChange.apply( this, arguments );

		this.renderDeviceStrip();
		this.markDeviceControls();

		this.scrollToEditedElement();
	},

	onChildviewSettingsChange( childView ) {
		var editedElementView = this.getOption( 'editedElementView' ),
			editedElementType = editedElementView.model.get( 'elType' );

		if ( 'widget' === editedElementType ) {
			editedElementType = editedElementView.model.get( 'widgetType' );
		}

		refraction.channels.editor
			.trigger( 'change', childView, editedElementView )
			.trigger( 'change:' + editedElementType, childView, editedElementView )
			.trigger( 'change:' + editedElementType + ':' + childView.model.get( 'name' ), childView, editedElementView );
	},
} );

module.exports = EditorView;
