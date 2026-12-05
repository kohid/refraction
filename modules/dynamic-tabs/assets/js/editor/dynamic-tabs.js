/**
 * Dynamic Tabs in the editor (0.160.0). Your own tabs: each container goes into .rf-dt__panels as a panel (the
 * front-end handler gives the panels their ids and shows the open one). Posts and Categories: the widget's template
 * only draws an empty frame (data-remote), so the view asks the site to draw the widget with its settings as they are
 * now and puts the tabs and their content in, then runs the handler on them.
 */
class View extends $e.components.get( 'nested-elements' ).exports.NestedView {
	filter( child, index ) {
		child.attributes.dataIndex = index + 1;

		return true;
	}

	onAddChild( childView ) {
		childView.$el.addClass( 'rf-dt__panel' );
	}

	onRender( ...args ) {
		if ( super.onRender ) {
			super.onRender( ...args );
		}

		this.drawRemote();
	}

	drawRemote() {
		const box = this.el.querySelector( '.rf-dt[data-remote]' );

		if ( ! box ) {
			return;
		}

		box.classList.add( 'is-loading' );
		this.remoteTicket = ( this.remoteTicket || 0 ) + 1;

		const ticket = this.remoteTicket;
		const data = this.model.toJSON( { remove: [ 'default', 'editSettings', 'defaultEditSettings' ] } );

		window.clearTimeout( this.remoteTimer );
		// Several settings changed in a row (typing a slug): one request, for the last.
		this.remoteTimer = window.setTimeout( () => {
			refractionCommon.ajax.addRequest( 'render_widget', {
				unique_id: 'rf-dt-' + this.model.get( 'id' ) + '-' + ticket,
				data: { data },
				success: ( response ) => {
					if ( ticket !== this.remoteTicket || this.isDestroyed || ! box.isConnected ) {
						return;
					}

					const doc = new DOMParser().parseFromString( response && response.render ? response.render : '', 'text/html' );
					const fresh = doc.querySelector( '.rf-dt' );

					if ( fresh ) {
						box.innerHTML = fresh.innerHTML;
					}

					box.removeAttribute( 'data-remote' );
					box.classList.remove( 'is-loading' );
					refractionFrontend.elementsHandler.runReadyTrigger( this.el );
				},
				error: () => box.classList.remove( 'is-loading' ),
			} );
		}, 250 );
	}
}

export class DynamicTabs extends refraction.modules.elements.types.NestedElementBase {
	getType() {
		return 'refraction-dynamic-tabs';
	}

	getView() {
		return View;
	}

	getModel() {
		if ( this.Model ) {
			return this.Model;
		}

		const Base = super.getModel();

		// A new widget's example heading and text get their own ids, as in Image Stack.
		this.Model = class extends Base {
			getDefaultChildren() {
				const withIds = ( element ) => ( {
					...element,
					id: refractionCommon.helpers.getUniqueId(),
					settings: { ...( element.settings || {} ) },
					elements: ( element.elements || [] ).map( withIds ),
				} );

				return super.getDefaultChildren().map( ( child ) => ( { ...withIds( structuredClone( child ) ), isLocked: true } ) );
			}
		};

		return this.Model;
	}
}

export default DynamicTabs;
