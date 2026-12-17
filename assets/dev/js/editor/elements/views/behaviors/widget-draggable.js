export default class extends Marionette.Behavior {
	events() {
		return {
			dragstart: 'onDragStart',
			drag: 'onDrag',
			dragstop: 'onDragStop',
		};
	}

	initialize() {
		super.initialize();

		this.listenTo( refraction.channels.dataEditMode, 'switch', this.toggle );

		// Save this instance for external use eg: ( hooks ).
		this.view.options.draggable = this;

		this.isActive = false;
	}

	activate() {
		this.isActive = true;

		this.$el.draggable( {
			addClasses: false,
		} );
	}

	deactivate() {
		if ( ! this.$el.draggable( 'instance' ) ) {
			return;
		}

		this.isActive = false;

		this.$el.draggable( 'destroy' );
	}

	toggle() {
		const isAbsolute = this.view.getEditModel().getSetting( '_position' );

		this.deactivate();

		if ( isAbsolute && this.view.getContainer().isDesignable() ) {
			this.activate();
		}
	}

	onRender() {
		_.defer( () => this.toggle() );
	}

	onDestroy() {
		this.deactivate();
	}

	/**
	 * The preview's Floating script (0.181.0), which keeps an element inside its main container's Edge.
	 */
	edgeLimiter() {
		const win = this.$el[ 0 ]?.ownerDocument?.defaultView;

		return win && win.refractionFloating && win.refractionFloating.limitDrag ? win.refractionFloating : null;
	}

	onDragStart( event ) {
		event.stopPropagation();

		this.edgeLimiter()?.dragging( this.$el[ 0 ], true );

		this.view.model.trigger( 'request:edit' );
	}

	// 0.181.0: the main container's Edge holds the dragged element inside it, so the saved offsets stay inside too.
	onDrag( event, ui ) {
		this.edgeLimiter()?.limitDrag( this.$el[ 0 ], ui.position );
	}

	onDragStop( event, ui ) {
		event.stopPropagation();

		this.edgeLimiter()?.limitDrag( this.$el[ 0 ], ui.position );
		setTimeout( () => this.edgeLimiter()?.dragging( this.$el[ 0 ], false ), 300 );

		const currentDeviceMode = refractionFrontend.getCurrentDeviceMode(),
			deviceSuffix = 'desktop' === currentDeviceMode ? '' : '_' + currentDeviceMode,
			editModel = this.view.getEditModel(),
			hOrientation = editModel.getSetting( '_offset_orientation_h' ),
			vOrientation = editModel.getSetting( '_offset_orientation_v' ),
			settingToChange = {},
			isRTL = refractionFrontend.config.is_rtl;

		const parentWidth = this.$el.offsetParent().width(),
			elementWidth = this.$el.outerWidth( true ),
			left = ui.position.left,
			right = parentWidth - left - elementWidth;

		let	xPos = isRTL ? right : left,
			yPos = ui.position.top,
			offsetX = '_offset_x',
			offsetY = '_offset_y';

		if ( 'end' === hOrientation ) {
			xPos = parentWidth - xPos - elementWidth;
			offsetX = '_offset_x_end';
		}

		const offsetXUnit = editModel.getSetting( offsetX + deviceSuffix ).unit;

		xPos = refraction.helpers.elementSizeToUnit( this.$el, xPos, offsetXUnit );

		const parentHeight = this.$el.offsetParent().height(),
			elementHeight = this.$el.outerHeight( true );

		if ( 'end' === vOrientation ) {
			yPos = parentHeight - yPos - elementHeight;
			offsetY = '_offset_y_end';
		}

		const offsetYUnit = editModel.getSetting( offsetY + deviceSuffix ).unit;

		yPos = refraction.helpers.elementSizeToUnit( this.$el, yPos, offsetYUnit );

		settingToChange[ offsetX + deviceSuffix ] = { size: xPos, unit: offsetXUnit };
		settingToChange[ offsetY + deviceSuffix ] = { size: yPos, unit: offsetYUnit };

		$e.run( 'document/elements/settings', {
			container: this.view.container,
			settings: settingToChange,
			options: {
				external: true,
			},
		} );

		setTimeout( () => {
			this.$el.css( {
				top: '',
				left: '',
				right: '',
				bottom: '',
				width: '',
				height: '',
			} );
		}, 250 );
	}
}
