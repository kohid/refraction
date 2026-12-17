import { default as RepeaterRow } from 'refraction-controls/repeater-row';

export default class extends RepeaterRow {
	ui() {
		const ui = super.ui();

		ui.sortButton = '.refraction-repeater-tool-sort';

		return ui;
	}

	getTemplate() {
		return '#tmpl-refraction-global-style-repeater-row';
	}

	/**
	 * A Global Colors / Fonts row has no title to open: it is always open, so its fields (the colour or the font, and
	 * its name) are built with it. The editor's list rows build theirs only when opened (0.76.0); without this the
	 * Site Settings rows showed only their move and delete buttons.
	 *
	 * @return {boolean} Always true.
	 */
	filter() {
		this.fieldsBuilt = true;

		return true;
	}

	events() {
		return {
			'click @ui.removeButton': 'onRemoveButtonClick',
			'keyup @ui.removeButton': 'onRemoveButtonPress',
		};
	}

	updateColorValue() {
		this.$colorValue.text( this.model.get( 'color' ) );
	}

	getDisabledRemoveButtons() {
		if ( ! this.ui.disabledRemoveButtons ) {
			this.ui.disabledRemoveButtons = this.$el.find( '.refraction-repeater-tool-remove--disabled' );
		}

		return this.ui.disabledRemoveButtons;
	}

	getRemoveButton() {
		return this.ui.removeButton.add( this.getDisabledRemoveButtons() );
	}

	triggers() {
		return {};
	}

	onChildviewRender( childView ) {
		const isColor = 'color' === childView.model.get( 'type' ),
			isPopoverToggle = 'popover_toggle' === childView.model.get( 'type' ),
			$controlInputWrapper = childView.$el.find( '.refraction-control-input-wrapper' );

		let globalType = '',
			globalTypeTranslated = '';

		if ( isColor ) {
			this.$colorValue = jQuery( '<div>', { class: 'e-global-colors__color-value refraction-control-unit-3' } );

			$controlInputWrapper
				.prepend( this.getRemoveButton(), this.$colorValue )
				.prepend( this.ui.sortButton );

			globalType = 'color';
			globalTypeTranslated = __( 'Color', 'refraction' );

			this.updateColorValue();
		}

		if ( isPopoverToggle ) {
			$controlInputWrapper
				.append( this.getRemoveButton() )
				.append( this.ui.sortButton );

			globalType = 'font';
			globalTypeTranslated = __( 'Font', 'refraction' );
		}

		if ( isColor || isPopoverToggle ) {
			const removeButtons = this.getDisabledRemoveButtons();

			this.ui.removeButton.data( 'e-global-type', globalType );

			this.ui.removeButton.tipsy( {
				/* Translators: %s: Font/Color. */
				title: () => sprintf( __( 'Delete Global %s', 'refraction' ), globalTypeTranslated ),
				gravity: () => 's',
			} );

			removeButtons.tipsy( {
				/* Translators: %s: Font/Color. */
				title: () => sprintf( __( 'System %s can\'t be deleted', 'refraction' ), globalTypeTranslated ),
				gravity: () => 's',
			} );
		}
	}

	onModelChange( model ) {
		if ( undefined !== model.changed.color ) {
			this.updateColorValue();
		}
	}

	onRemoveButtonClick() {
		const globalType = this.ui.removeButton.data( 'e-global-type' ),
			globalTypeTranslatedCapitalized = 'font' === globalType ? __( 'Font', 'refraction' ) : __( 'Color', 'refraction' ),
			globalTypeTranslatedLowercase = 'font' === globalType ? __( 'font', 'refraction' ) : __( 'color', 'refraction' ),
			/* Translators: 1: Font/Color, 2: typography/color. */
			translatedMessage = sprintf( __( 'You\'re about to delete a Global %1$s. Note that if it\'s being used anywhere on your site, it will inherit a default %1$s.', 'refraction' ), globalTypeTranslatedCapitalized, globalTypeTranslatedLowercase );

		this.confirmDeleteModal = refractionCommon.dialogsManager.createWidget( 'confirm', {
			className: 'e-global__confirm-delete',
			/* Translators: %s: Font/Color. */
			headerMessage: sprintf( __( 'Delete Global %s', 'refraction' ), globalTypeTranslatedCapitalized ),
			message: '<i class="rficon-info-circle"></i> ' + translatedMessage,
			strings: {
				confirm: __( 'Delete', 'refraction' ),
				cancel: __( 'Cancel', 'refraction' ),
			},
			hide: {
				onBackgroundClick: false,
			},
			onConfirm: () => {
				this.trigger( 'click:remove' );
			},
		} );

		this.confirmDeleteModal.show();
	}

	onRemoveButtonPress( event ) {
		const ENTER_KEY = 13,
			SPACE_KEY = 32;

		if ( ENTER_KEY === event.keyCode || SPACE_KEY === event.keyCode ) {
			event.currentTarget.click();
			event.stopPropagation();
		}
	}
}
